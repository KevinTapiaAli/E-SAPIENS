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
import { IdentityServiceModule } from '../src/services/identity.module';

/**
 * Flujo completo por el gateway real: gateway → servicio de identidad y
 * académico (HTTP con token interno) → PostgreSQL/Redis locales. Los datos se
 * crean en una transacción sin confirmar y se descartan con ROLLBACK.
 */
describe('Gestión de contraseñas por el gateway (e2e)', () => {
  const marker = `password-${randomUUID()}`;
  const variables = [
    'INTERNAL_SERVICE_TOKEN',
    'IDENTITY_SERVICE_URL',
    'ACADEMIC_SERVICE_URL',
  ] as const;
  const environment = variables.map((name) => process.env[name]);
  // Contraseñas aleatorias de esta ejecución; nunca se imprimen.
  const initial = randomBytes(24).toString('hex');
  const accounts = {
    admin: { id: randomUUID(), role: 'administrador' },
    general: { id: randomUUID(), role: 'administrador_general' },
    teacher: { id: randomUUID(), role: 'docente' },
    student: { id: randomUUID(), role: 'estudiante' },
  };
  const email = (name: keyof typeof accounts) =>
    `${marker}-${name}@example.test`;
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
      const name = `password_test_${++savepoint}`;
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

  async function startService(module: Type<unknown>): Promise<string> {
    const moduleRef = await Test.createTestingModule({ imports: [module] })
      .overrideProvider(DatabaseService)
      .useValue(fakeDatabase)
      .compile();
    const app = moduleRef.createNestApplication();
    // Claves Redis aisladas y con vencimiento; sin FLUSHDB.
    const redis = moduleRef.get(RedisService);
    const consumeWindow = redis.consumeWindow.bind(redis);
    jest
      .spyOn(redis, 'consumeWindow')
      .mockImplementation((key, seconds) =>
        consumeWindow(`${marker}:${key}`, seconds),
      );
    configureHttp(app);
    await app.listen(0, '127.0.0.1');
    apps.push(app);
    const { port } = app.getHttpServer().address() as AddressInfo;
    return `http://127.0.0.1:${port}`;
  }

  const post = (path: string, cookie = '') =>
    request(gateway.getHttpServer())
      .post(`/api/v1/${path}`)
      .set('Origin', origin)
      .set('Cookie', cookie);
  const get = (path: string, cookie = '') =>
    request(gateway.getHttpServer())
      .get(`/api/v1/${path}`)
      .set('Cookie', cookie);
  const cookieFrom = (headers: Record<string, unknown>): string => {
    const value = headers['set-cookie'];
    if (!Array.isArray(value) || typeof value[0] !== 'string')
      throw new Error('Missing session cookie');
    return value[0].split(';')[0];
  };
  const login = async (name: keyof typeof accounts, password: string) =>
    cookieFrom(
      (
        await post('identity/login')
          .send({ email: email(name), password })
          .expect(200)
      ).headers,
    );
  const expectBlocked = (response: request.Response) => {
    expect(response.status).toBe(403);
    expect(response.headers['content-type']).toMatch(
      /^application\/problem\+json/,
    );
    expect(response.body.code).toBe('PASSWORD_CHANGE_REQUIRED');
  };

  beforeAll(async () => {
    process.env.INTERNAL_SERVICE_TOKEN = randomBytes(32).toString('hex');
    // Los servicios no consultan la base hasta recibir solicitudes.
    process.env.IDENTITY_SERVICE_URL = await startService(
      IdentityServiceModule,
    );
    process.env.ACADEMIC_SERVICE_URL = await startService(
      AcademicServiceModule,
    );
    const config = apps[0].get(ConfigService);
    const url = new URL(config.getOrThrow<string>('DATABASE_URL'));
    if (
      config.get('NODE_ENV') === 'production' ||
      !['local', 'test'].includes(config.get<string>('APP_ENV') ?? '') ||
      !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ||
      !['/esapiens', '/esapiens_test'].includes(url.pathname)
    )
      throw new Error('Password E2E requires a local test database.');
    origin = new URL(config.getOrThrow<string>('APP_URL')).origin;

    db = new Client({
      connectionString: url.toString(),
      connectionTimeoutMillis: 3000,
    });
    await db.connect();
    await db.query('BEGIN');
    const encoded = await hashPassword(initial);
    for (const [name, account] of Object.entries(accounts)) {
      await db.query(
        "INSERT INTO lms.usuarios(id,email,username,nombres,apellidos,password_hash,estado,aprobado_en) VALUES($1::uuid,$2,$1::text,'Prueba','Contraseñas',$3,'aprobado',now())",
        [account.id, email(name as keyof typeof accounts), encoded],
      );
      const assigned = await db.query(
        'INSERT INTO lms.usuario_roles(usuario_id,rol_id) SELECT $1,id FROM lms.roles WHERE codigo=$2',
        [account.id, account.role],
      );
      if (assigned.rowCount !== 1)
        throw new Error('Run db:migrate before password E2E');
    }
    await db.query(
      "INSERT INTO lms.perfiles_docentes(usuario_id,especialidad) VALUES($1,'Pruebas')",
      [accounts.teacher.id],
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

  it('restablece, obliga a cambiar la contraseña y revoca las sesiones anteriores', async () => {
    const admin = await login('admin', initial);
    const previous = await login('student', initial);

    const reset = await post(
      `identity/accounts/${accounts.student.id}/password-reset`,
      admin,
    )
      .send({ reason: '  Olvidó su contraseña   en clase ' })
      .expect(200);
    expect(reset.headers['cache-control']).toMatch(/no-store/);
    const temporary: unknown = reset.body.temporaryPassword;
    if (typeof temporary !== 'string') throw new Error('Missing password');
    expect(temporary).toMatch(/^[A-HJ-NP-Za-km-np-z2-9]{16,20}$/);
    expect(Object.keys(reset.body)).toEqual(['temporaryPassword']);

    // Sesión previa revocada y contraseña anterior sin validez.
    await get('identity/me', previous).expect(401);
    const old = await post('identity/login')
      .send({ email: email('student'), password: initial })
      .expect(401);
    expect(old.body.code).toBe('INVALID_CREDENTIALS');

    // La temporal entra, pero solo permite me, password y logout.
    const first = await post('identity/login')
      .send({ email: email('student'), password: temporary })
      .expect(200);
    expect(first.body.mustChangePassword).toBe(true);
    const current = cookieFrom(first.headers);
    const other = await login('student', temporary);
    const me = await get('identity/me', current).expect(200);
    expect(me.body.mustChangePassword).toBe(true);
    expectBlocked(await get('academic/overview/estudiante', current));
    expectBlocked(await get('identity/dashboard/estudiante', current));
    expectBlocked(await get('analytics/dashboard?days=7', current));

    // Cambia la contraseña: vuelve el acceso y la otra sesión queda revocada.
    const next = randomBytes(20).toString('hex');
    const changed = await post('identity/password', current)
      .send({ currentPassword: temporary, newPassword: next })
      .expect(204);
    expect(changed.text).toBe('');
    const after = await get('identity/me', current).expect(200);
    expect(after.body.mustChangePassword).toBe(false);
    await get('academic/overview/estudiante', current).expect(200);
    await get('identity/dashboard/estudiante', current).expect(200);
    await get('identity/me', other).expect(401);
    await post('identity/login')
      .send({ email: email('student'), password: temporary })
      .expect(401);
    await login('student', next);
    await post('identity/logout', current).send({}).expect(200);
    await get('identity/me', current).expect(401);

    // Auditoría: quién, a quién y por qué; nunca la contraseña ni su hash.
    const audit = await db.query<{ responsable_id: string; motivo: string }>(
      'SELECT responsable_id,motivo FROM lms.restablecimientos_contrasena WHERE usuario_id=$1',
      [accounts.student.id],
    );
    expect(audit.rows).toEqual([
      {
        responsable_id: accounts.admin.id,
        motivo: 'Olvidó su contraseña en clase',
      },
    ]);
    const fields = await db.query<{ actor_id: string; campos: string[] }>(
      "SELECT actor_id,campos FROM lms.auditoria WHERE tabla='usuarios' AND registro_id=$1 AND accion='UPDATE' AND 'debe_cambiar_contrasena'=ANY(campos)",
      [accounts.student.id],
    );
    // Misma transacción de prueba: se compara sin depender del orden.
    expect(fields.rows.map((row) => row.actor_id).sort()).toEqual(
      [accounts.admin.id, accounts.student.id].sort(),
    );
    for (const row of fields.rows)
      expect(row.campos).not.toContain('password_hash');
    const leaked = await db.query(
      "SELECT 1 FROM lms.auditoria a WHERE a.campos::text LIKE '%' || $1 || '%' UNION ALL SELECT 1 FROM lms.restablecimientos_contrasena r WHERE r.motivo LIKE '%' || $1 || '%'",
      [temporary],
    );
    expect(leaked.rowCount).toBe(0);
  }, 30000);

  it('aplica la jerarquía y exige identity.manage para restablecer', async () => {
    const teacher = await login('teacher', initial);
    const denied = await post(
      `identity/accounts/${accounts.student.id}/password-reset`,
      teacher,
    )
      .send({ reason: 'Intento sin permiso' })
      .expect(403);
    expect(denied.body.code).toBe('INSUFFICIENT_PERMISSION');
    const admin = await login('admin', initial);
    const general = await post(
      `identity/accounts/${accounts.general.id}/password-reset`,
      admin,
    )
      .send({ reason: 'Intento de director' })
      .expect(403);
    expect(general.body.code).toBe('ACCOUNT_PROTECTED');
    const own = await post(
      `identity/accounts/${accounts.admin.id}/password-reset`,
      admin,
    )
      .send({ reason: 'Intento propio' })
      .expect(403);
    expect(own.body.code).toBe('OWN_PASSWORD_RESET_FORBIDDEN');
    // El docente conserva su contraseña: ningún intento la cambió.
    await login('teacher', initial);
  }, 30000);

  it('limita los intentos fallidos de cambio: el 11.º responde 429 con Retry-After', async () => {
    const teacher = await login('teacher', initial);
    for (let attempt = 1; attempt <= 10; attempt++) {
      const failed = await post('identity/password', teacher)
        .send({
          currentPassword: `incorrecta-${attempt}-${randomUUID()}`,
          newPassword: randomBytes(20).toString('hex'),
        })
        .expect(400);
      expect(failed.body.code).toBe('CURRENT_PASSWORD_INVALID');
    }
    const limited = await post('identity/password', teacher)
      .send({
        currentPassword: `incorrecta-11-${randomUUID()}`,
        newPassword: randomBytes(20).toString('hex'),
      })
      .expect(429);
    expect(limited.body.code).toBe('AUTH_RATE_LIMITED');
    expect(Number(limited.headers['retry-after'])).toBeGreaterThan(0);
    // 400 y 429 nunca cierran la sesión.
    await get('identity/me', teacher).expect(200);
  }, 60000);
});
