import { randomBytes, randomUUID } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { INestApplication, type Type } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { Client, PoolClient } from 'pg';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureHttp } from '../src/common/http/configure-http';
import { DatabaseService } from '../src/infrastructure/database/database.service';
import { RedisService } from '../src/infrastructure/redis/redis.service';
import { hashPassword } from '../src/modules/identity/password';
import { AcademicServiceModule } from '../src/services/academic.module';
import { ContentServiceModule } from '../src/services/content.module';
import { IdentityServiceModule } from '../src/services/identity.module';

/**
 * Administración de la biblioteca por el gateway real: gateway → identidad,
 * académico y contenido (HTTP con token interno) → PostgreSQL/Redis locales.
 * Todo ocurre en una transacción sin confirmar que se descarta con ROLLBACK.
 */
describe('Administración de la biblioteca por el gateway (e2e)', () => {
  const marker = `biblioteca-${randomUUID().slice(0, 8)}`;
  const variables = [
    'INTERNAL_SERVICE_TOKEN',
    'IDENTITY_SERVICE_URL',
    'ACADEMIC_SERVICE_URL',
    'CONTENT_SERVICE_URL',
  ] as const;
  const environment = variables.map((name) => process.env[name]);
  // Contraseña aleatoria de esta ejecución; nunca se imprime.
  const password = randomBytes(24).toString('hex');
  const accounts = {
    director: { id: randomUUID(), role: 'administrador' },
    teacher: { id: randomUUID(), role: 'docente' },
    student: { id: randomUUID(), role: 'estudiante' },
  };
  const email = (name: keyof typeof accounts) =>
    `${marker}-${name}@example.test`;
  const courseId = randomUUID();
  const modules = [randomUUID(), randomUUID()];
  let db: Client;
  let origin: string;
  let savepoint = 0;
  const apps: INestApplication[] = [];
  let gateway: INestApplication;

  const fakeDatabase = {
    query: (sql: string, params: unknown[]) => db.query(sql, params),
    transaction: async <T>(
      work: (client: PoolClient) => Promise<T>,
    ): Promise<T> => {
      const name = `library_test_${++savepoint}`;
      await db.query(`SAVEPOINT ${name}`);
      try {
        const value = await work(db as unknown as PoolClient);
        await db.query(`RELEASE SAVEPOINT ${name}`);
        return value;
      } catch (error) {
        await db.query(`ROLLBACK TO SAVEPOINT ${name}`);
        await db.query(`RELEASE SAVEPOINT ${name}`);
        throw error;
      }
    },
  };

  async function startService(
    module: Type<unknown>,
    usesRedis = true,
  ): Promise<string> {
    const moduleRef = await Test.createTestingModule({ imports: [module] })
      .overrideProvider(DatabaseService)
      .useValue(fakeDatabase)
      .compile();
    const app = moduleRef.createNestApplication();
    // Claves Redis aisladas y con vencimiento; sin FLUSHDB.
    if (usesRedis) {
      const redis = moduleRef.get(RedisService);
      const consumeWindow = redis.consumeWindow.bind(redis);
      jest
        .spyOn(redis, 'consumeWindow')
        .mockImplementation((key, seconds) =>
          consumeWindow(`${marker}:${key}`, seconds),
        );
    }
    configureHttp(app);
    await app.listen(0, '127.0.0.1');
    apps.push(app);
    const { port } = app.getHttpServer().address() as AddressInfo;
    return `http://127.0.0.1:${port}`;
  }

  const api = () => request(gateway.getHttpServer());
  const admin = 'academic/management/library';
  const cookieFrom = (headers: Record<string, unknown>): string => {
    const value = headers['set-cookie'];
    if (!Array.isArray(value) || typeof value[0] !== 'string')
      throw new Error('Missing session cookie');
    return value[0].split(';')[0];
  };
  const login = async (name: keyof typeof accounts) =>
    cookieFrom(
      (
        await api()
          .post('/api/v1/identity/login')
          .set('Origin', origin)
          .send({ email: email(name), password })
          .expect(200)
      ).headers,
    );
  const publicIds = async () =>
    (
      (
        await api()
          .get('/api/v1/library')
          .query({ q: marker, limit: 24 })
          .expect(200)
      ).body as { items: { id: string }[] }
    ).items.map((item) => item.id);
  const ficha = (overrides: Record<string, unknown> = {}) => ({
    title: `Contabilidad de costos ${marker}`,
    type: 'libro',
    description: `Ficha de prueba ${marker} con capítulos y bibliografía.`,
    publisher: 'Editorial de prueba',
    year: 2024,
    isbn: '978-84-376-0494-7',
    authors: [`Autora ${marker}`, `Autor ${marker}`],
    chapters: [
      { title: 'Costos directos', pageStart: 1, pageEnd: 20 },
      { title: 'Costos indirectos', pageStart: 21, pageEnd: 40 },
    ],
    modules: [
      {
        moduleId: modules[0],
        citation: 'Lectura previa del capítulo 1.',
        required: true,
      },
    ],
    published: true,
    ...overrides,
  });
  const count = async (table: string, itemId: string) =>
    Number(
      (
        await db.query<{ n: string }>(
          `SELECT count(*) AS n FROM lms.${table} WHERE item_id=$1`,
          [itemId],
        )
      ).rows[0].n,
    );

  beforeAll(async () => {
    process.env.INTERNAL_SERVICE_TOKEN = randomBytes(32).toString('hex');
    process.env.IDENTITY_SERVICE_URL = await startService(
      IdentityServiceModule,
    );
    process.env.ACADEMIC_SERVICE_URL = await startService(
      AcademicServiceModule,
    );
    process.env.CONTENT_SERVICE_URL = await startService(
      ContentServiceModule,
      false,
    );
    const config = apps[0].get(ConfigService);
    const url = new URL(config.getOrThrow<string>('DATABASE_URL'));
    if (
      config.get('NODE_ENV') === 'production' ||
      !['local', 'test'].includes(config.get<string>('APP_ENV') ?? '') ||
      !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ||
      !['/esapiens', '/esapiens_test'].includes(url.pathname)
    )
      throw new Error('Library E2E requires a local test database.');
    origin = new URL(config.getOrThrow<string>('APP_URL')).origin;

    db = new Client({
      connectionString: url.toString(),
      connectionTimeoutMillis: 3000,
    });
    await db.connect();
    await db.query('BEGIN');
    const encoded = await hashPassword(password);
    for (const [name, account] of Object.entries(accounts)) {
      await db.query(
        "INSERT INTO lms.usuarios(id,email,username,nombres,apellidos,password_hash,estado,aprobado_en) VALUES($1::uuid,$2,$1::text,'Prueba','Biblioteca',$3,'aprobado',now())",
        [account.id, email(name as keyof typeof accounts), encoded],
      );
      const assigned = await db.query(
        'INSERT INTO lms.usuario_roles(usuario_id,rol_id) SELECT $1,id FROM lms.roles WHERE codigo=$2',
        [account.id, account.role],
      );
      if (assigned.rowCount !== 1)
        throw new Error('Run db:migrate before library E2E');
    }
    await db.query(
      "INSERT INTO lms.perfiles_docentes(usuario_id,especialidad) VALUES($1,'Pruebas')",
      [accounts.teacher.id],
    );
    const category = await db.query<{ id: string }>(
      "INSERT INTO lms.categorias_curso(nombre,slug) VALUES('Pruebas',$1) RETURNING id",
      [`categoria-${marker}`],
    );
    await db.query(
      "INSERT INTO lms.cursos(id,categoria_id,titulo,slug,descripcion,objetivos,nivel,duracion_horas,creado_por) VALUES($1,$2,$3,$3,'Materia de prueba','Objetivos de prueba','Inicial',10,$4)",
      [
        courseId,
        category.rows[0].id,
        `materia-${marker}`,
        accounts.director.id,
      ],
    );
    for (const [index, id] of modules.entries())
      await db.query(
        "INSERT INTO lms.modulos(id,curso_id,titulo,descripcion,orden) VALUES($1,$2,$3,'Módulo de prueba',$4)",
        [id, courseId, `Módulo ${index + 1}`, index + 1],
      );
    const gatewayRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    gateway = gatewayRef.createNestApplication();
    configureHttp(gateway);
    await gateway.init();
  }, 60000);

  afterAll(async () => {
    try {
      if (db) await db.query('ROLLBACK').finally(() => db.end());
    } finally {
      if (gateway) await gateway.close();
      for (const app of apps) await app.close();
      variables.forEach((name, index) => {
        if (environment[index] === undefined) delete process.env[name];
        else process.env[name] = environment[index];
      });
    }
  });

  it('crea, edita, oculta y vuelve a publicar una ficha visible en la biblioteca pública', async () => {
    const director = await login('director');
    const student = await login('student');

    // 1. Un director crea una ficha publicada.
    const created = await api()
      .post(`/api/v1/${admin}`)
      .set('Origin', origin)
      .set('Cookie', director)
      .send(ficha())
      .expect(201);
    expect(created.headers['cache-control']).toMatch(/no-store/);
    const itemId = created.body.itemId as string;
    expect(itemId).toMatch(/^[0-9a-f-]{36}$/);

    // 2. Aparece en la biblioteca pública, con su detalle.
    expect(await publicIds()).toContain(itemId);
    const visible = await api().get(`/api/v1/library/${itemId}`).expect(200);
    expect(visible.body).toMatchObject({
      title: `Contabilidad de costos ${marker}`,
      authors: [`Autora ${marker}`, `Autor ${marker}`],
      sections: [
        { title: 'Costos directos', pageStart: 1, pageEnd: 20 },
        { title: 'Costos indirectos', pageStart: 21, pageEnd: 40 },
      ],
    });
    // Un estudiante la guarda en Mi biblioteca.
    await api()
      .post(`/api/v1/academic/saved-library/${itemId}`)
      .set('Origin', origin)
      .set('Cookie', student)
      .send({ saved: true })
      .expect(201);

    // 3. La edita: reemplaza autores, capítulos y módulos sin restos.
    await api()
      .patch(`/api/v1/${admin}/${itemId}`)
      .set('Origin', origin)
      .set('Cookie', director)
      .send(
        ficha({
          title: `Costos aplicados ${marker}`,
          authors: [`autora   ${marker}`.toUpperCase(), `Nueva ${marker}`],
          chapters: [{ title: 'Único capítulo', pageStart: 5 }],
          modules: [
            {
              moduleId: modules[1],
              citation: 'Consulta complementaria.',
              required: false,
            },
          ],
        }),
      )
      .expect(200);
    const detail = await api()
      .get(`/api/v1/${admin}/${itemId}`)
      .set('Cookie', director)
      .expect(200);
    expect(detail.body).toMatchObject({
      title: `Costos aplicados ${marker}`,
      published: true,
      // El autor existente se reutiliza aunque cambien mayúsculas y espacios.
      authors: [`Autora ${marker}`, `Nueva ${marker}`],
      chapters: [{ title: 'Único capítulo', pageStart: 5, pageEnd: null }],
      modules: [
        {
          moduleId: modules[1],
          moduleTitle: 'Módulo 2',
          courseId,
          courseTitle: `materia-${marker}`,
          citation: 'Consulta complementaria.',
          required: false,
        },
      ],
    });
    expect(await count('biblioteca_autores', itemId)).toBe(2);
    expect(await count('biblioteca_secciones', itemId)).toBe(1);
    expect(await count('modulo_biblioteca', itemId)).toBe(1);
    const authors = await db.query(
      'SELECT count(*)::int AS n FROM lms.autores WHERE nombre LIKE $1',
      [`%${marker}`],
    );
    expect(authors.rows[0].n).toBe(3);

    // 4. La oculta: desaparece de la lista y del detalle públicos.
    const hidden = await api()
      .post(`/api/v1/${admin}/${itemId}/hide`)
      .set('Origin', origin)
      .set('Cookie', director)
      .send({ reason: 'Edición en revisión' })
      .expect(200);
    expect(hidden.body.published).toBe(false);
    expect(await publicIds()).not.toContain(itemId);
    const gone = await api().get(`/api/v1/library/${itemId}`).expect(404);
    expect(gone.body.code).toBe('LIBRARY_ITEM_NOT_FOUND');
    // Sigue en la administración y no se borró ninguna fila.
    const hiddenList = await api()
      .get(`/api/v1/${admin}`)
      .query({ q: marker, state: 'ocultas' })
      .set('Cookie', director)
      .expect(200);
    expect(hiddenList.body.items).toEqual([
      expect.objectContaining({ id: itemId, published: false }),
    ]);
    const kept = await db.query(
      `SELECT b.publicado,(SELECT count(*)::int FROM lms.biblioteca_guardados g WHERE g.item_id=b.id) AS saved
       FROM lms.biblioteca_items b WHERE b.id=$1`,
      [itemId],
    );
    expect(kept.rows).toEqual([{ publicado: false, saved: 1 }]);

    // 5. La vuelve a publicar: reaparece, también en Mi biblioteca.
    await api()
      .post(`/api/v1/${admin}/${itemId}/publish`)
      .set('Origin', origin)
      .set('Cookie', director)
      .send({})
      .expect(200);
    expect(await publicIds()).toContain(itemId);
    await api().get(`/api/v1/library/${itemId}`).expect(200);
    const saved = await api()
      .get('/api/v1/academic/saved-library')
      .set('Cookie', student)
      .expect(200);
    expect(saved.body.items.map((i: { id: string }) => i.id)).toContain(itemId);

    // Cada escritura quedó auditada con el director como actor.
    const audit = await db.query(
      'SELECT accion,campos FROM lms.auditoria WHERE tabla=$1 AND registro_id=$2 AND actor_id=$3 ORDER BY ocurrido_en,id',
      ['biblioteca_items', itemId, accounts.director.id],
    );
    expect(audit.rows.map((r: { accion: string }) => r.accion).sort()).toEqual([
      'INSERT',
      'UPDATE',
      'UPDATE',
      'UPDATE',
    ]);
  }, 60000);

  it('rechaza al docente, valida los datos y responde problemas claros', async () => {
    const teacher = await login('teacher');
    const director = await login('director');
    for (const response of [
      await api()
        .post(`/api/v1/${admin}`)
        .set('Origin', origin)
        .set('Cookie', teacher)
        .send(ficha()),
      await api().get(`/api/v1/${admin}`).set('Cookie', teacher),
    ]) {
      expect(response.status).toBe(403);
      expect(response.headers['content-type']).toMatch(
        /^application\/problem\+json/,
      );
      expect(response.body.code).toBe('INSUFFICIENT_PERMISSION');
    }

    const invalid = await api()
      .post(`/api/v1/${admin}`)
      .set('Origin', origin)
      .set('Cookie', director)
      .send(
        ficha({
          title: 'ab',
          year: 999,
          chapters: [{ title: 'C1', pageStart: 9, pageEnd: 3 }],
        }),
      )
      .expect(400);
    expect(invalid.body.code).toBe('VALIDATION_ERROR');
    expect(
      (invalid.body.errors as { field: string }[]).map((e) => e.field),
    ).toEqual(expect.arrayContaining(['title', 'year', 'chapters.0.pageEnd']));

    const noModule = await api()
      .post(`/api/v1/${admin}`)
      .set('Origin', origin)
      .set('Cookie', director)
      .send(
        ficha({
          modules: [
            { moduleId: randomUUID(), citation: 'Cita', required: false },
          ],
        }),
      )
      .expect(404);
    expect(noModule.body.code).toBe('MODULE_NOT_FOUND');

    const missing = await api()
      .patch(`/api/v1/${admin}/${randomUUID()}`)
      .set('Origin', origin)
      .set('Cookie', director)
      .send(ficha())
      .expect(404);
    expect(missing.body.code).toBe('LIBRARY_ITEM_NOT_FOUND');

    // Sin el origen de la aplicación no hay escrituras.
    await api()
      .post(`/api/v1/${admin}`)
      .set('Cookie', director)
      .send(ficha())
      .expect(403);

    const options = await api()
      .get(`/api/v1/${admin}/modules`)
      .set('Cookie', director)
      .expect(200);
    expect(options.body).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          courseId,
          modules: [
            expect.objectContaining({ id: modules[0], order: 1 }),
            expect.objectContaining({ id: modules[1], order: 2 }),
          ],
        }),
      ]),
    );
  }, 60000);
});
