import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import type { PoolClient } from 'pg';
import type { SessionUser } from '@esapiens/contracts';
import type { DatabaseService } from '../../infrastructure/database/database.service';
import { IdentityService } from '../identity/identity.service';
import type { IdentitySecurityService } from '../identity/identity-security.service';
import type { AcademicWriteLimiter } from '../academic/academic-write-limiter';
import { LibraryManagementController } from './library-management.controller';
import {
  LibraryItemEditorDto,
  LibraryManagementQuery,
  LibraryVisibilityDto,
} from './library-management.dto';
import { LibraryManagementService } from './library-management.service';

const ITEM = '11111111-1111-4111-8111-111111111111';
const MODULE_A = '22222222-2222-4222-8222-222222222222';
const MODULE_B = '33333333-3333-4333-8333-333333333333';

const user = (roles: string[], permissions: string[]): SessionUser => ({
  id: '44444444-4444-4444-8444-444444444444',
  email: 'persona@example.test',
  firstName: 'Persona',
  lastName: 'Prueba',
  timeZone: 'America/La_Paz',
  roles,
  permissions,
});
// Permisos reales de las migraciones 0002 y 0005.
const director = user(
  ['administrador'],
  ['dashboard.admin', 'academic.read', 'academic.edit', 'identity.manage'],
);
const general = user(
  ['administrador_general'],
  ['dashboard.admin', 'academic.read', 'academic.edit', 'commerce.manage'],
);
const teacher = user(['docente'], ['dashboard.teacher', 'teaching.manage']);
const student = user(['estudiante'], ['dashboard.student', 'classroom.study']);

function body(overrides: Record<string, unknown> = {}) {
  return {
    title: 'Contabilidad básica',
    type: 'libro',
    description: 'Introducción práctica a la contabilidad.',
    publisher: 'Editorial de prueba',
    year: 2024,
    isbn: '978-84-376-0494-7',
    authors: ['Ana Pérez', 'Luis Rojas'],
    chapters: [
      { title: 'Capítulo 1', pageStart: 1, pageEnd: 20 },
      { title: 'Capítulo 2', pageStart: 21 },
    ],
    modules: [
      {
        moduleId: MODULE_A,
        citation: 'Lectura del capítulo 1.',
        required: true,
      },
    ],
    published: true,
    ...overrides,
  };
}

/** Misma configuración de validación que configureHttp. */
async function errors(plain: Record<string, unknown>) {
  const dto = plainToInstance(LibraryItemEditorDto, plain);
  const found = await validate(dto, {
    whitelist: true,
    forbidNonWhitelisted: true,
    forbidUnknownValues: true,
  });
  const fields: string[] = [];
  const walk = (list: typeof found, prefix = '') =>
    list.forEach((error) => {
      const field = `${prefix}${error.property}`;
      if (Object.keys(error.constraints ?? {}).length) fields.push(field);
      walk(error.children ?? [], `${field}.`);
    });
  walk(found);
  return { dto, fields };
}

describe('LibraryItemEditorDto', () => {
  it('acepta una ficha válida y normaliza textos opcionales y autores', async () => {
    const { dto, fields } = await errors(
      body({
        publisher: '   ',
        isbn: '0-306-40615-2',
        authors: ['  Ana   Pérez '],
        modules: [
          {
            moduleId: MODULE_A.toUpperCase(),
            citation: 'Cita válida',
            required: false,
          },
        ],
      }),
    );
    expect(fields).toEqual([]);
    expect(dto.publisher).toBeNull();
    expect(dto.authors).toEqual(['Ana Pérez']);
    expect(dto.modules[0].moduleId).toBe(MODULE_A);
  });

  it.each([
    ['título de 2 caracteres', { title: 'ab' }, 'title'],
    ['título de 201 caracteres', { title: 'a'.repeat(201) }, 'title'],
    ['año 999', { year: 999 }, 'year'],
    ['año 3001', { year: 3001 }, 'year'],
    [
      'ISBN con dígito de control incorrecto',
      { isbn: '978-84-376-0494-8' },
      'isbn',
    ],
    ['ISBN con letras', { isbn: 'ISBN 978843760494' }, 'isbn'],
    ['tipo desconocido', { type: 'revista' }, 'type'],
    [
      'descripción de 9 caracteres',
      { description: 'Muy corta' },
      'description',
    ],
    [
      'editorial de 201 caracteres',
      { publisher: 'e'.repeat(201) },
      'publisher',
    ],
    [
      '11 autores',
      { authors: Array.from({ length: 11 }, (_, i) => `Autor ${i}`) },
      'authors',
    ],
    ['autor de 1 carácter', { authors: ['A'] }, 'authors'],
    [
      'autor repetido sin distinguir mayúsculas',
      { authors: ['Ana Pérez', 'ana  pérez'] },
      'authors',
    ],
    [
      '101 capítulos',
      { chapters: Array.from({ length: 101 }, (_, i) => ({ title: `C${i}` })) },
      'chapters',
    ],
    [
      'página final menor que la inicial',
      { chapters: [{ title: 'C1', pageStart: 10, pageEnd: 9 }] },
      'chapters.0.pageEnd',
    ],
    [
      'página final sin inicial',
      { chapters: [{ title: 'C1', pageEnd: 9 }] },
      'chapters.0.pageEnd',
    ],
    [
      'página inicial 0',
      { chapters: [{ title: 'C1', pageStart: 0 }] },
      'chapters.0.pageStart',
    ],
    [
      'capítulo sin título',
      { chapters: [{ title: '  ' }] },
      'chapters.0.title',
    ],
    [
      'módulo repetido',
      {
        modules: [
          { moduleId: MODULE_A, citation: 'Primera cita', required: true },
          {
            moduleId: MODULE_A.toUpperCase(),
            citation: 'Otra cita',
            required: false,
          },
        ],
      },
      'modules',
    ],
    [
      'módulo sin UUID',
      { modules: [{ moduleId: 'abc', citation: 'Cita', required: true }] },
      'modules.0.moduleId',
    ],
    [
      'cita de 2 caracteres',
      { modules: [{ moduleId: MODULE_A, citation: 'ab', required: true }] },
      'modules.0.citation',
    ],
    [
      '21 módulos',
      {
        modules: Array.from({ length: 21 }, (_, i) => ({
          moduleId: `${'0'.repeat(8)}-0000-4000-8000-${String(i).padStart(12, '0')}`,
          citation: 'Cita',
          required: false,
        })),
      },
      'modules',
    ],
    ['publicado sin booleano', { published: 'sí' }, 'published'],
  ])('rechaza %s', async (_label, overrides, field) => {
    expect((await errors(body(overrides))).fields).toContain(field);
  });

  it('acepta los límites exactos', async () => {
    const { fields } = await errors(
      body({
        title: 'abc',
        year: 1000,
        authors: Array.from({ length: 10 }, (_, i) => `Autor ${i}`),
        chapters: [{ title: 'C', pageStart: 5, pageEnd: 5 }],
        modules: [],
      }),
    );
    expect(fields).toEqual([]);
    expect(
      (await errors(body({ title: 'a'.repeat(200), year: 3000 }))).fields,
    ).toEqual([]);
  });

  it('rechaza campos desconocidos y valida el motivo y el filtro', async () => {
    expect((await errors(body({ ficha_publica: false }))).fields).toContain(
      'ficha_publica',
    );
    const reason = plainToInstance(LibraryVisibilityDto, { reason: 'abc' });
    expect(await validate(reason)).toHaveLength(1);
    const empty = plainToInstance(LibraryVisibilityDto, { reason: '  ' });
    expect(await validate(empty)).toHaveLength(0);
    expect(empty.reason).toBeNull();
    const query = plainToInstance(LibraryManagementQuery, {
      state: 'borradas',
    });
    expect(await validate(query)).toHaveLength(1);
    expect(plainToInstance(LibraryManagementQuery, {}).state).toBe('todas');
  });
});

type Recorded = { sql: string; params: unknown[] };
type Responder = (sql: string, params: unknown[]) => unknown;

/** Cliente y base simulados que registran cada consulta. */
function harness(respond: Responder = () => undefined) {
  const calls: Recorded[] = [];
  const query = jest.fn((sql: string, params: unknown[] = []) => {
    calls.push({ sql: sql.replace(/\s+/g, ' ').trim(), params });
    const value = respond(sql, params) as
      { rows: unknown[]; rowCount?: number } | undefined;
    const rows = value?.rows ?? [];
    return Promise.resolve({ rows, rowCount: value?.rowCount ?? rows.length });
  });
  const client = { query } as unknown as PoolClient;
  const db = {
    query,
    transaction: <T>(work: (c: PoolClient) => Promise<T>) => work(client),
  } as unknown as DatabaseService;
  const identity = {
    authorize: IdentityService.prototype.authorize,
  } as unknown as IdentityService;
  return { calls, service: new LibraryManagementService(db, identity) };
}

const current = {
  titulo: 'Contabilidad básica',
  tipo: 'libro',
  descripcion: 'Introducción práctica a la contabilidad.',
  editorial: 'Editorial de prueba',
  anio: 2024,
  isbn: '978-84-376-0494-7',
  publicado: true,
};
/** Respuestas de una ficha existente con relaciones previas. */
function existing(authorIds: Record<string, string> = {}): Responder {
  return (sql, params) => {
    if (/FROM lms\.biblioteca_items WHERE id=\$1 FOR UPDATE/.test(sql))
      return { rows: [current] };
    if (/FROM lms\.modulos WHERE id = ANY/.test(sql))
      return { rows: (params[0] as string[]).map((id) => ({ id })) };
    if (/AS authors,/.test(sql) && sql.trim().endsWith('AS modules'))
      return {
        rows: [
          {
            authors: ['Autor viejo'],
            chapters: [{ title: 'Viejo', pageStart: 1, pageEnd: 2 }],
            modules: [
              { moduleId: MODULE_B, citation: 'Vieja', required: false },
            ],
          },
        ],
      };
    if (/SELECT id FROM lms\.autores/.test(sql)) {
      const id = authorIds[String(params[0]).toLowerCase()];
      return { rows: id ? [{ id }] : [] };
    }
    if (/INSERT INTO lms\.autores/.test(sql))
      return { rows: [{ id: `nuevo-${String(params[0])}` }] };
    if (/INSERT INTO lms\.biblioteca_items/.test(sql))
      return { rows: [{ id: ITEM }] };
    return undefined;
  };
}
const dto = (overrides: Record<string, unknown> = {}) =>
  plainToInstance(LibraryItemEditorDto, body(overrides));

describe('LibraryManagementService', () => {
  it.each([
    ['director académico', director],
    ['administrador general', general],
  ])('permite al %s listar, crear, editar y ocultar', async (_label, actor) => {
    const { service } = harness(existing());
    await expect(
      service.list(actor, plainToInstance(LibraryManagementQuery, {})),
    ).resolves.toEqual({ items: [], nextCursor: null });
    await expect(service.create(actor, dto())).resolves.toMatchObject({
      itemId: ITEM,
    });
    await expect(service.update(actor, ITEM, dto())).resolves.toBeDefined();
    await expect(service.setPublished(actor, ITEM, false)).resolves.toEqual(
      expect.objectContaining({ published: false }),
    );
  });

  it.each([
    ['docente', teacher],
    ['estudiante', student],
    ['director sin academic.edit', user(['administrador'], ['academic.read'])],
  ])('responde 403 al %s sin tocar la base', async (_label, actor) => {
    const { service, calls } = harness(existing());
    const attempts = [
      () => service.list(actor, plainToInstance(LibraryManagementQuery, {})),
      () => service.detail(actor, ITEM),
      () => service.moduleOptions(actor),
      () => service.create(actor, dto()),
      () => service.update(actor, ITEM, dto()),
      () => service.setPublished(actor, ITEM, true),
    ];
    for (const attempt of attempts)
      await expect(attempt()).rejects.toBeInstanceOf(ForbiddenException);
    expect(calls).toEqual([]);
  });

  it('la edición reemplaza autores, capítulos y módulos sin dejar restos', async () => {
    const { service, calls } = harness(existing());
    await service.update(
      director,
      ITEM,
      dto({
        authors: ['Nueva Autora'],
        chapters: [{ title: 'Único capítulo', pageStart: 3, pageEnd: 4 }],
        modules: [
          { moduleId: MODULE_A, citation: 'Cita nueva', required: true },
        ],
      }),
    );
    const sql = calls.map((c) => c.sql);
    const index = (pattern: RegExp) => sql.findIndex((s) => pattern.test(s));
    // Bloquea la ficha antes de cualquier escritura y fija el actor.
    expect(index(/FOR UPDATE/)).toBe(0);
    expect(sql[1]).toContain("set_config('app.actor_id'");
    for (const table of [
      'biblioteca_autores',
      'biblioteca_secciones',
      'modulo_biblioteca',
    ]) {
      const removed = index(
        new RegExp(`DELETE FROM lms\\.${table} WHERE item_id=\\$1`),
      );
      const added = index(new RegExp(`INSERT INTO lms\\.${table}`));
      expect(removed).toBeGreaterThan(0);
      expect(added).toBeGreaterThan(removed);
      expect(calls[removed].params).toEqual([ITEM]);
    }
    // Solo las relaciones nuevas, en orden.
    const insert = (table: string) =>
      calls.find((c) => c.sql.startsWith(`INSERT INTO lms.${table}`))!;
    expect(insert('biblioteca_autores').params).toEqual([
      ITEM,
      ['nuevo-Nueva Autora'],
    ]);
    expect(insert('biblioteca_secciones').params).toEqual([
      ITEM,
      ['Único capítulo'],
      [3],
      [4],
    ]);
    expect(insert('modulo_biblioteca').params).toEqual([
      ITEM,
      [MODULE_A],
      ['Cita nueva'],
      [true],
    ]);
    // Nunca borra la ficha ni los guardados.
    expect(sql.some((s) => /DELETE FROM lms\.biblioteca_items/.test(s))).toBe(
      false,
    );
    expect(sql.some((s) => /biblioteca_guardados/.test(s))).toBe(false);
    const audit = insert('auditoria');
    expect(audit.params).toEqual([
      director.id,
      ITEM,
      'UPDATE',
      ['autores', 'capitulos', 'modulos'],
    ]);
  });

  it('sin relaciones nuevas solo borra las anteriores y audita los campos cambiados', async () => {
    const { service, calls } = harness(existing());
    await service.update(
      director,
      ITEM,
      dto({
        title: 'Título nuevo',
        authors: [],
        chapters: [],
        modules: [],
        published: false,
      }),
    );
    expect(calls.filter((c) => c.sql.startsWith('DELETE'))).toHaveLength(3);
    expect(
      calls.some((c) =>
        /INSERT INTO lms\.(biblioteca_autores|biblioteca_secciones|modulo_biblioteca)/.test(
          c.sql,
        ),
      ),
    ).toBe(false);
    expect(
      calls.find((c) => c.sql.startsWith('INSERT INTO lms.auditoria'))!
        .params[3],
    ).toEqual(['autores', 'capitulos', 'modulos', 'publicado', 'titulo']);
  });

  it('reutiliza el autor existente por nombre y crea solo los nuevos', async () => {
    const { service, calls } = harness(
      existing({ 'ana pérez': 'autor-existente' }),
    );
    await service.create(
      director,
      dto({ authors: ['  ana   Pérez', 'Luis Rojas'] }),
    );
    const lookups = calls.filter((c) =>
      c.sql.startsWith('SELECT id FROM lms.autores'),
    );
    expect(lookups.map((c) => c.params)).toEqual([
      ['ana Pérez'],
      ['Luis Rojas'],
    ]);
    expect(lookups[0].sql).toContain(
      "lower(regexp_replace(btrim(nombre), '\\s+', ' ', 'g')) = lower($1)",
    );
    const created = calls.filter((c) =>
      c.sql.startsWith('INSERT INTO lms.autores'),
    );
    expect(created.map((c) => c.params)).toEqual([['Luis Rojas']]);
    // Bloqueo por nombre para no duplicar autores en altas concurrentes.
    expect(
      calls.filter((c) => c.sql.includes('pg_advisory_xact_lock')),
    ).toHaveLength(2);
    expect(
      calls.find((c) => c.sql.startsWith('INSERT INTO lms.biblioteca_autores'))!
        .params,
    ).toEqual([ITEM, ['autor-existente', 'nuevo-Luis Rojas']]);
  });

  it('crea la ficha con sus datos y audita la inserción', async () => {
    const { service, calls } = harness(existing());
    await expect(
      service.create(
        director,
        dto({ published: false, publisher: null, isbn: null, year: null }),
      ),
    ).resolves.toEqual({
      itemId: ITEM,
      message: 'Ficha creada como oculta. Publícala cuando esté lista.',
    });
    const item = calls.find((c) =>
      c.sql.startsWith('INSERT INTO lms.biblioteca_items'),
    )!;
    expect(item.params).toEqual([
      'Contabilidad básica',
      'libro',
      'Introducción práctica a la contabilidad.',
      null,
      null,
      null,
      false,
    ]);
    expect(
      calls.find((c) => c.sql.startsWith('INSERT INTO lms.auditoria'))!.params,
    ).toEqual([
      director.id,
      ITEM,
      'INSERT',
      [
        'autores',
        'capitulos',
        'descripcion',
        'modulos',
        'publicado',
        'tipo',
        'titulo',
      ],
    ]);
    // Las relaciones se insertan sin DELETE previo de otra ficha.
    expect(
      calls
        .filter((c) => c.sql.startsWith('DELETE'))
        .every((c) => c.params[0] === ITEM),
    ).toBe(true);
  });

  it('ocultar solo cambia publicado: no borra filas ni toca los guardados', async () => {
    const { service, calls } = harness(existing());
    await expect(
      service.setPublished(director, ITEM, false, 'Edición desactualizada'),
    ).resolves.toEqual({
      published: false,
      message:
        'Ficha oculta. Dejó de aparecer en la biblioteca pública; los guardados de los estudiantes se conservan.',
    });
    const sql = calls.map((c) => c.sql);
    expect(sql.some((s) => /DELETE/i.test(s))).toBe(false);
    expect(sql.some((s) => /biblioteca_guardados/.test(s))).toBe(false);
    expect(calls.find((c) => c.sql.startsWith('UPDATE'))).toEqual({
      sql: 'UPDATE lms.biblioteca_items SET publicado=$2 WHERE id=$1',
      params: [ITEM, false],
    });
    expect(
      calls.find((c) => c.sql.startsWith('INSERT INTO lms.auditoria'))!
        .params[3],
    ).toEqual(['publicado']);
  });

  it('publicar una ficha ya publicada no escribe ni audita', async () => {
    const { service, calls } = harness(existing());
    await expect(
      service.setPublished(general, ITEM, true),
    ).resolves.toMatchObject({ published: true });
    expect(calls.some((c) => /^(UPDATE|INSERT)/.test(c.sql))).toBe(false);
  });

  it('responde 404 LIBRARY_ITEM_NOT_FOUND y MODULE_NOT_FOUND', async () => {
    const missing = harness(() => ({ rows: [] }));
    for (const attempt of [
      () => missing.service.detail(director, ITEM),
      () => missing.service.update(director, ITEM, dto()),
      () => missing.service.setPublished(director, ITEM, false),
    ]) {
      const error = await attempt().catch((e: unknown) => e);
      expect(error).toBeInstanceOf(NotFoundException);
      expect((error as NotFoundException).getResponse()).toMatchObject({
        code: 'LIBRARY_ITEM_NOT_FOUND',
      });
    }
    const noModule = harness((sql, params) =>
      /FROM lms\.modulos WHERE id = ANY/.test(sql)
        ? { rows: [], rowCount: 0 }
        : existing()(sql, params),
    );
    const error = await noModule.service
      .create(director, dto())
      .catch((e: unknown) => e);
    expect((error as NotFoundException).getResponse()).toMatchObject({
      code: 'MODULE_NOT_FOUND',
    });
    expect(noModule.calls.some((c) => c.sql.startsWith('INSERT'))).toBe(false);
  });

  it('lista con búsqueda, filtro y cursor, y arma los detalles y opciones', async () => {
    const rows = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
    const { service, calls } = harness((sql) =>
      sql.includes('FROM lms.cursos c JOIN lms.modulos')
        ? { rows: [{ courseId: 'x', modules: [] }] }
        : sql.includes('WHERE b.id = $1::uuid')
          ? { rows: [{ id: ITEM }] }
          : { rows },
    );
    const query = plainToInstance(LibraryManagementQuery, {
      q: ' costos ',
      state: 'ocultas',
      limit: '2',
      cursor: ITEM,
    });
    await expect(service.list(director, query)).resolves.toEqual({
      items: rows.slice(0, 2),
      nextCursor: 'b',
    });
    expect(calls[0].params).toEqual(['costos', 'ocultas', ITEM, 3]);
    await expect(service.detail(director, ITEM)).resolves.toEqual({ id: ITEM });
    await expect(service.moduleOptions(director)).resolves.toEqual([
      { courseId: 'x', modules: [] },
    ]);
  });
});

describe('LibraryManagementController', () => {
  function controller(actor: SessionUser) {
    const order: string[] = [];
    const security = {
      checkOrigin: jest.fn(() => order.push('origin')),
      token: jest.fn(() => 'token'),
    } as unknown as IdentitySecurityService;
    const identity = {
      authenticate: jest.fn(() => {
        order.push('session');
        return Promise.resolve(actor);
      }),
    } as unknown as IdentityService;
    const limiter = {
      check: jest.fn(() => {
        order.push('limit');
        return Promise.resolve();
      }),
    } as unknown as AcademicWriteLimiter;
    const setPublished = jest.fn(() => Promise.resolve({ message: 'ok' }));
    const service = {
      authorize: jest.fn((u: SessionUser) => {
        order.push('permission');
        IdentityService.prototype.authorize(
          u,
          'administrador',
          'academic.edit',
        );
      }),
      create: jest.fn(() => Promise.resolve({ message: 'ok', itemId: ITEM })),
      update: jest.fn(() => Promise.resolve({ message: 'ok' })),
      setPublished,
      list: jest.fn(() => Promise.resolve({ items: [], nextCursor: null })),
      detail: jest.fn(() => Promise.resolve({ id: ITEM })),
      moduleOptions: jest.fn(() => Promise.resolve([])),
    } as unknown as LibraryManagementService;
    const request = {} as never;
    return {
      order,
      setPublished,
      request,
      api: new LibraryManagementController(
        identity,
        security,
        limiter,
        service,
      ),
    };
  }

  it('verifica origen, sesión, permiso y límite antes de escribir', async () => {
    const { api, order, setPublished, request } = controller(director);
    await api.create(request, dto());
    await api.update(request, ITEM, dto());
    await api.publish(request, ITEM, { reason: 'Revisada' });
    await api.hide(request, ITEM, {});
    expect(order).toEqual(
      Array.from({ length: 4 }, () => [
        'origin',
        'session',
        'permission',
        'limit',
      ]).flat(),
    );
    expect(setPublished.mock.calls).toEqual([
      [director, ITEM, true, 'Revisada'],
      [director, ITEM, false, undefined],
    ]);
  });

  it('un docente recibe 403 sin consumir el límite de escrituras', async () => {
    const { api, order, request } = controller(teacher);
    await expect(api.create(request, dto())).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(order).toEqual(['origin', 'session', 'permission']);
  });

  it('las lecturas usan la sesión sin verificar origen', async () => {
    const { api, order, request } = controller(director);
    await api.list(request, plainToInstance(LibraryManagementQuery, {}));
    await api.detail(request, ITEM);
    await api.modules(request);
    expect(order).toEqual(['session', 'session', 'session']);
  });
});
