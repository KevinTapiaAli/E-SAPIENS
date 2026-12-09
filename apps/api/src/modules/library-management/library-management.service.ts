import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import type { PoolClient } from 'pg';
import type {
  LibraryModuleOption,
  ManagedLibraryItem,
  ManagedLibrarySummary,
  PublicPage,
  SessionUser,
} from '@esapiens/contracts';
import { DatabaseService } from '../../infrastructure/database/database.service';
import { IdentityService } from '../identity/identity.service';
import {
  LibraryItemEditorDto,
  LibraryManagementQuery,
} from './library-management.dto';

type ItemRow = {
  titulo: string;
  tipo: string;
  descripcion: string;
  editorial: string | null;
  anio: number | null;
  isbn: string | null;
  publicado: boolean;
};
type Relations = {
  authors: string[];
  chapters: {
    title: string;
    pageStart?: number | null;
    pageEnd?: number | null;
  }[];
  modules: { moduleId: string; citation: string; required: boolean }[];
};

const summaryFields = `b.id, b.titulo AS title, b.tipo AS type, b.publicado AS published,
  b.ficha_publica AS "publicSheet", b.anio AS year,
  COALESCE((SELECT jsonb_agg(a.nombre ORDER BY ba.orden)
    FROM lms.biblioteca_autores ba JOIN lms.autores a ON a.id = ba.autor_id
    WHERE ba.item_id = b.id), '[]'::jsonb) AS authors,
  (SELECT count(*)::int FROM lms.modulo_biblioteca mb WHERE mb.item_id = b.id) AS "moduleCount",
  to_char(b.updated_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS "updatedAt"`;

const NOT_FOUND = {
  code: 'LIBRARY_ITEM_NOT_FOUND',
  message: 'La ficha no existe.',
};

/** Forma comparable de autores, capítulos y módulos para la auditoría. */
function canonical(relations: Relations) {
  return {
    autores: JSON.stringify(relations.authors.map((a) => a.toLowerCase())),
    capitulos: JSON.stringify(
      relations.chapters.map((c) => [
        c.title,
        c.pageStart ?? null,
        c.pageEnd ?? null,
      ]),
    ),
    modulos: JSON.stringify(
      relations.modules
        .map((m) => [m.moduleId.toLowerCase(), m.citation, m.required])
        .sort((a, b) => String(a[0]).localeCompare(String(b[0]))),
    ),
  };
}

/**
 * Administración de fichas de biblioteca sin SQL manual. Ocultar es
 * publicado=false: nunca se borran fichas ni las listas personales de los
 * estudiantes. Las tablas de biblioteca no tienen el trigger de auditoría, así
 * que cada escritura registra su fila en lms.auditoria con el mismo formato.
 */
@Injectable()
export class LibraryManagementService {
  private readonly logger = new Logger(LibraryManagementService.name);

  constructor(
    private readonly db: DatabaseService,
    private readonly identity: IdentityService,
  ) {}

  authorize(user: SessionUser) {
    this.identity.authorize(user, 'administrador', 'academic.edit');
  }

  async list(
    user: SessionUser,
    query: LibraryManagementQuery,
  ): Promise<PublicPage<ManagedLibrarySummary>> {
    this.authorize(user);
    const result = await this.db.query<ManagedLibrarySummary>(
      `SELECT ${summaryFields} FROM lms.biblioteca_items b
       WHERE ($1::text = '' OR strpos(lower(b.titulo || ' ' || b.descripcion), lower($1)) > 0)
         AND ($2::text = 'todas' OR ($2 = 'publicadas' AND b.publicado) OR ($2 = 'ocultas' AND NOT b.publicado))
         AND ($3::uuid IS NULL OR b.id > $3::uuid)
       ORDER BY b.id LIMIT $4`,
      [query.q ?? '', query.state, query.cursor ?? null, query.limit + 1],
    );
    const items = result.rows.slice(0, query.limit);
    return {
      items,
      nextCursor:
        result.rows.length > query.limit ? (items.at(-1)?.id ?? null) : null,
    };
  }

  async detail(user: SessionUser, id: string): Promise<ManagedLibraryItem> {
    this.authorize(user);
    const result = await this.db.query<ManagedLibraryItem>(
      `SELECT ${summaryFields}, b.descripcion AS description, b.editorial AS publisher, b.isbn,
       COALESCE((SELECT jsonb_agg(jsonb_build_object('title', s.titulo, 'pageStart', s.pagina_inicio, 'pageEnd', s.pagina_fin) ORDER BY s.orden)
         FROM lms.biblioteca_secciones s WHERE s.item_id = b.id), '[]'::jsonb) AS chapters,
       COALESCE((SELECT jsonb_agg(jsonb_build_object('moduleId', m.id, 'moduleTitle', m.titulo, 'moduleOrder', m.orden,
           'courseId', c.id, 'courseTitle', c.titulo, 'citation', mb.cita, 'required', mb.obligatorio)
           ORDER BY c.titulo, m.orden, m.id)
         FROM lms.modulo_biblioteca mb JOIN lms.modulos m ON m.id = mb.modulo_id JOIN lms.cursos c ON c.id = m.curso_id
         WHERE mb.item_id = b.id), '[]'::jsonb) AS modules
       FROM lms.biblioteca_items b WHERE b.id = $1::uuid`,
      [id],
    );
    if (!result.rows[0]) throw new NotFoundException(NOT_FOUND);
    return result.rows[0];
  }

  async moduleOptions(user: SessionUser): Promise<LibraryModuleOption[]> {
    this.authorize(user);
    const result = await this.db.query<LibraryModuleOption>(
      `SELECT c.id AS "courseId", c.titulo AS "courseTitle", c.estado AS "courseStatus",
       jsonb_agg(jsonb_build_object('id', m.id, 'title', m.titulo, 'order', m.orden) ORDER BY m.orden, m.id) AS modules
       FROM lms.cursos c JOIN lms.modulos m ON m.curso_id = c.id
       GROUP BY c.id ORDER BY c.titulo, c.id LIMIT 500`,
    );
    return result.rows;
  }

  async create(user: SessionUser, dto: LibraryItemEditorDto) {
    this.authorize(user);
    return this.db.transaction(async (client) => {
      await this.actor(client, user);
      await this.assertModules(client, dto);
      const inserted = await client.query<{ id: string }>(
        `INSERT INTO lms.biblioteca_items(titulo,tipo,descripcion,editorial,anio,isbn,publicado)
         VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING id`,
        [
          dto.title,
          dto.type,
          dto.description,
          dto.publisher ?? null,
          dto.year ?? null,
          dto.isbn ?? null,
          dto.published,
        ],
      );
      const id = inserted.rows[0].id;
      await this.replaceRelations(client, id, dto);
      await this.audit(client, user, id, 'INSERT', [
        'titulo',
        'tipo',
        'descripcion',
        'publicado',
        ...(dto.publisher ? ['editorial'] : []),
        ...(dto.year ? ['anio'] : []),
        ...(dto.isbn ? ['isbn'] : []),
        ...(dto.authors.length ? ['autores'] : []),
        ...(dto.chapters.length ? ['capitulos'] : []),
        ...(dto.modules.length ? ['modulos'] : []),
      ]);
      return {
        message: dto.published
          ? 'Ficha creada y publicada en la biblioteca.'
          : 'Ficha creada como oculta. Publícala cuando esté lista.',
        itemId: id,
      };
    });
  }

  async update(user: SessionUser, id: string, dto: LibraryItemEditorDto) {
    this.authorize(user);
    return this.db.transaction(async (client) => {
      const current = await this.lock(client, id);
      await this.actor(client, user);
      await this.assertModules(client, dto);
      const before = canonical(await this.relations(client, id));
      await client.query(
        `UPDATE lms.biblioteca_items SET titulo=$2,tipo=$3,descripcion=$4,editorial=$5,anio=$6,isbn=$7,publicado=$8 WHERE id=$1`,
        [
          id,
          dto.title,
          dto.type,
          dto.description,
          dto.publisher ?? null,
          dto.year ?? null,
          dto.isbn ?? null,
          dto.published,
        ],
      );
      await this.replaceRelations(client, id, dto);
      const after = canonical(dto);
      const next: ItemRow = {
        titulo: dto.title,
        tipo: dto.type,
        descripcion: dto.description,
        editorial: dto.publisher ?? null,
        anio: dto.year ?? null,
        isbn: dto.isbn ?? null,
        publicado: dto.published,
      };
      const changed = [
        ...(Object.keys(next) as (keyof ItemRow)[]).filter(
          (key) => current[key] !== next[key],
        ),
        ...(Object.keys(after) as (keyof typeof after)[]).filter(
          (key) => before[key] !== after[key],
        ),
      ];
      if (changed.length) await this.audit(client, user, id, 'UPDATE', changed);
      return { message: 'Ficha guardada.' };
    });
  }

  async setPublished(
    user: SessionUser,
    id: string,
    published: boolean,
    reason?: string | null,
  ) {
    this.authorize(user);
    return this.db.transaction(async (client) => {
      const current = await this.lock(client, id);
      await this.actor(client, user);
      if (current.publicado !== published) {
        await client.query(
          'UPDATE lms.biblioteca_items SET publicado=$2 WHERE id=$1',
          [id, published],
        );
        await this.audit(client, user, id, 'UPDATE', ['publicado']);
      }
      // Sin columna para el motivo (no hay migraciones): queda en el registro de la aplicación.
      this.logger.log(
        `Ficha ${id} ${published ? 'publicada' : 'oculta'} por ${user.id}${reason ? ` · motivo: ${reason}` : ''}`,
      );
      return {
        message: published
          ? 'Ficha publicada. Ya aparece en la biblioteca pública.'
          : 'Ficha oculta. Dejó de aparecer en la biblioteca pública; los guardados de los estudiantes se conservan.',
        published,
      };
    });
  }

  private async actor(client: PoolClient, user: SessionUser) {
    await client.query("SELECT set_config('app.actor_id',$1,true)", [user.id]);
  }

  private async lock(client: PoolClient, id: string): Promise<ItemRow> {
    const result = await client.query<ItemRow>(
      'SELECT titulo,tipo,descripcion,editorial,anio,isbn,publicado FROM lms.biblioteca_items WHERE id=$1 FOR UPDATE',
      [id],
    );
    if (!result.rows[0]) throw new NotFoundException(NOT_FOUND);
    return result.rows[0];
  }

  private async assertModules(client: PoolClient, dto: LibraryItemEditorDto) {
    if (!dto.modules.length) return;
    const ids = dto.modules.map((m) => m.moduleId);
    const found = await client.query(
      'SELECT id FROM lms.modulos WHERE id = ANY($1::uuid[]) FOR SHARE',
      [ids],
    );
    if (found.rowCount !== ids.length)
      throw new NotFoundException({
        code: 'MODULE_NOT_FOUND',
        message:
          'Uno de los módulos elegidos ya no existe. Recarga la lista de materias.',
      });
  }

  private async relations(client: PoolClient, id: string): Promise<Relations> {
    const result = await client.query<Relations>(
      `SELECT
       COALESCE((SELECT jsonb_agg(a.nombre ORDER BY ba.orden) FROM lms.biblioteca_autores ba
         JOIN lms.autores a ON a.id = ba.autor_id WHERE ba.item_id = $1), '[]'::jsonb) AS authors,
       COALESCE((SELECT jsonb_agg(jsonb_build_object('title', s.titulo, 'pageStart', s.pagina_inicio, 'pageEnd', s.pagina_fin) ORDER BY s.orden)
         FROM lms.biblioteca_secciones s WHERE s.item_id = $1), '[]'::jsonb) AS chapters,
       COALESCE((SELECT jsonb_agg(jsonb_build_object('moduleId', mb.modulo_id, 'citation', mb.cita, 'required', mb.obligatorio))
         FROM lms.modulo_biblioteca mb WHERE mb.item_id = $1), '[]'::jsonb) AS modules`,
      [id],
    );
    return result.rows[0];
  }

  /** Reemplaza autores, capítulos y módulos: lo anterior no deja restos. */
  private async replaceRelations(
    client: PoolClient,
    id: string,
    dto: LibraryItemEditorDto,
  ) {
    for (const table of [
      'biblioteca_autores',
      'biblioteca_secciones',
      'modulo_biblioteca',
    ])
      await client.query(`DELETE FROM lms.${table} WHERE item_id=$1`, [id]);
    const authorIds: string[] = [];
    for (const name of dto.authors)
      authorIds.push(await this.author(client, name));
    if (authorIds.length)
      await client.query(
        `INSERT INTO lms.biblioteca_autores(item_id,autor_id,orden)
         SELECT $1, a.id, a.n FROM unnest($2::uuid[]) WITH ORDINALITY AS a(id,n)`,
        [id, authorIds],
      );
    if (dto.chapters.length)
      await client.query(
        `INSERT INTO lms.biblioteca_secciones(item_id,titulo,pagina_inicio,pagina_fin,orden)
         SELECT $1, s.titulo, s.inicio, s.fin, s.n
         FROM unnest($2::text[], $3::int[], $4::int[]) WITH ORDINALITY AS s(titulo,inicio,fin,n)`,
        [
          id,
          dto.chapters.map((c) => c.title),
          dto.chapters.map((c) => c.pageStart ?? null),
          dto.chapters.map((c) => c.pageEnd ?? null),
        ],
      );
    if (dto.modules.length)
      await client.query(
        `INSERT INTO lms.modulo_biblioteca(item_id,modulo_id,cita,obligatorio)
         SELECT $1, m.modulo, m.cita, m.obligatorio
         FROM unnest($2::uuid[], $3::text[], $4::boolean[]) AS m(modulo,cita,obligatorio)`,
        [
          id,
          dto.modules.map((m) => m.moduleId),
          dto.modules.map((m) => m.citation),
          dto.modules.map((m) => m.required),
        ],
      );
  }

  /** Reutiliza el autor con el mismo nombre (sin mayúsculas ni espacios sobrantes). */
  private async author(client: PoolClient, name: string): Promise<string> {
    // Serializa altas concurrentes del mismo nombre para no duplicar autores.
    await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [
      `lms.autores:${name.toLowerCase()}`,
    ]);
    const existing = await client.query<{ id: string }>(
      `SELECT id FROM lms.autores
       WHERE lower(regexp_replace(btrim(nombre), '\\s+', ' ', 'g')) = lower($1)
       ORDER BY created_at, id LIMIT 1`,
      [name],
    );
    if (existing.rows[0]) return existing.rows[0].id;
    const created = await client.query<{ id: string }>(
      'INSERT INTO lms.autores(nombre) VALUES($1) RETURNING id',
      [name],
    );
    return created.rows[0].id;
  }

  private async audit(
    client: PoolClient,
    user: SessionUser,
    id: string,
    action: 'INSERT' | 'UPDATE',
    fields: string[],
  ) {
    await client.query(
      `INSERT INTO lms.auditoria(actor_id,tabla,registro_id,accion,campos)
       VALUES($1,'biblioteca_items',$2,$3,$4::text[])`,
      [user.id, id, action, [...fields].sort()],
    );
  }
}
