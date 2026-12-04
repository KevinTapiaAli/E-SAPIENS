import { randomBytes, randomUUID } from 'node:crypto';
import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Client, type PoolClient } from 'pg';
import type { SessionUser } from '@esapiens/contracts';
import { RuntimeModule } from '../src/common/runtime.module';
import { DatabaseService } from '../src/infrastructure/database/database.service';
import { IdentityService } from '../src/modules/identity/identity.service';
import { AttendanceService } from '../src/modules/academic/attendance.service';
import { ProgressService } from '../src/modules/academic/progress.service';
import { ProgressQuery } from '../src/modules/academic/progress.dto';
import type { SaveAttendanceDto } from '../src/modules/academic/attendance.dto';

describe('Asistencia: PostgreSQL fixtures isolated by ROLLBACK', () => {
  let module: TestingModule;
  let db: Client;
  let service: AttendanceService;
  let progress: ProgressService;
  let savepoint = 0;
  const [
    admin,
    teacher,
    otherTeacher,
    s1,
    s2,
    outsider,
    category,
    course,
    otherCourse,
    emptyCourse,
    mod,
    otherMod,
    finished1,
    finished2,
    finished3,
    cancelled,
    future,
    foreignSession,
  ] = Array.from({ length: 18 }, () => randomUUID());
  const marker = `attendance-${randomUUID()}`;
  const user = (id: string, roles: string[], permissions: string[]) =>
    ({
      id,
      email: `${id}@example.test`,
      firstName: 'Prueba',
      lastName: 'Asistencia',
      timeZone: 'America/La_Paz',
      roles,
      permissions,
    }) satisfies SessionUser;
  const teacherUser = user(
    teacher,
    ['docente'],
    ['teaching.manage', 'dashboard.teacher'],
  );
  const otherTeacherUser = user(otherTeacher, ['docente'], ['teaching.manage']);
  const adminUser = user(
    admin,
    ['administrador'],
    ['academic.read', 'academic.edit'],
  );
  const studentUser = (id: string) =>
    user(id, ['estudiante'], ['classroom.study']);
  const records = (...items: SaveAttendanceDto['records']) =>
    ({ records: items }) as SaveAttendanceDto;

  beforeAll(async () => {
    // One client serializes queries inside the uncommitted transaction.
    let pending: Promise<unknown> = Promise.resolve();
    const query = (sql: string, params?: unknown[]) => {
      const result = pending.then(() => db.query(sql, params));
      pending = result.catch(() => undefined);
      return result;
    };
    module = await Test.createTestingModule({
      imports: [RuntimeModule],
      providers: [
        AttendanceService,
        ProgressService,
        {
          provide: IdentityService,
          useValue: { authorize: IdentityService.prototype.authorize },
        },
        {
          provide: DatabaseService,
          useValue: {
            query,
            transaction: async <T>(
              work: (client: PoolClient) => Promise<T>,
            ): Promise<T> => {
              const name = `attendance_${++savepoint}`;
              await query(`SAVEPOINT ${name}`);
              try {
                const value = await work({ query } as unknown as PoolClient);
                await query(`RELEASE SAVEPOINT ${name}`);
                return value;
              } catch (error) {
                await query(`ROLLBACK TO SAVEPOINT ${name}`);
                await query(`RELEASE SAVEPOINT ${name}`);
                throw error;
              }
            },
          },
        },
      ],
    }).compile();
    const config = module.get(ConfigService);
    const url = new URL(config.getOrThrow<string>('DATABASE_URL'));
    if (
      config.get('NODE_ENV') === 'production' ||
      !['local', 'test'].includes(config.get<string>('APP_ENV') ?? '') ||
      !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ||
      !['/esapiens', '/esapiens_test', '/esapiens_demo_local'].includes(
        url.pathname,
      )
    )
      throw new Error('Attendance E2E requires a local/test database');
    db = new Client({
      connectionString: url.toString(),
      connectionTimeoutMillis: 10000,
      statement_timeout: 5000,
    });
    await db.connect();
    await db.query('BEGIN');
    service = module.get(AttendanceService);
    progress = module.get(ProgressService);
    const people: [string, string][] = [
      [admin, 'administrador'],
      [teacher, 'docente'],
      [otherTeacher, 'docente'],
      [s1, 'estudiante'],
      [s2, 'estudiante'],
      [outsider, 'estudiante'],
    ];
    for (const [index, [id, role]] of people.entries()) {
      await db.query(
        "INSERT INTO lms.usuarios(id,email,username,nombres,apellidos,password_hash,estado,aprobado_en) VALUES($1::uuid,$2,$1::text,$3,'Prueba',$4,'aprobado',now())",
        [
          id,
          `${marker}-${index}@example.test`,
          `Persona ${index}`,
          randomBytes(40).toString('hex'),
        ],
      );
      await db.query(
        'INSERT INTO lms.usuario_roles(usuario_id,rol_id) SELECT $1,id FROM lms.roles WHERE codigo=$2',
        [id, role],
      );
    }
    await db.query(
      "INSERT INTO lms.perfiles_docentes(usuario_id,especialidad) VALUES($1,'Pruebas'),($2,'Pruebas')",
      [teacher, otherTeacher],
    );
    await db.query(
      'INSERT INTO lms.categorias_curso(id,nombre,slug) VALUES($1,$2,$2)',
      [category, marker],
    );
    for (const [index, id] of [course, otherCourse, emptyCourse].entries())
      await db.query(
        "INSERT INTO lms.cursos(id,categoria_id,titulo,slug,descripcion,objetivos,nivel,duracion_horas,estado,creado_por,aprobado_por,aprobado_en) VALUES($1,$2,$3,$4,'Prueba','Prueba','Inicial',1,'publicado',$5,$5,now())",
        [id, category, `Materia ${index}`, `${marker}-${index}`, admin],
      );
    await db.query(
      'INSERT INTO lms.curso_docentes(curso_id,docente_id) VALUES($1,$3),($2,$4)',
      [course, otherCourse, teacher, otherTeacher],
    );
    await db.query(
      "INSERT INTO lms.modulos(id,curso_id,titulo,descripcion,orden,publicado) VALUES($1,$2,'Módulo','Prueba',1,true),($3,$4,'Módulo','Prueba',1,true)",
      [mod, course, otherMod, otherCourse],
    );
    for (const [student, subject] of [
      [s1, course],
      [s2, course],
      [s1, emptyCourse],
    ])
      await db.query(
        "INSERT INTO lms.inscripciones(estudiante_id,curso_id,inscrito_en) VALUES($1,$2,now()-interval '30 days')",
        [student, subject],
      );
    const session = (
      id: string,
      subject: string,
      moduleId: string,
      docente: string,
      days: number,
      status: string,
    ) =>
      db.query(
        `INSERT INTO lms.sesiones_clase(id,curso_id,modulo_id,docente_id,titulo,plataforma,enlace_privado,inicia_en,termina_en,estado)
        VALUES($1,$2,$3,$4,$5,'meet','https://privado.esapiens.test',now()+$6*interval '1 day',now()+$6*interval '1 day'+interval '90 minutes',$7)`,
        [id, subject, moduleId, docente, `Clase ${days}`, days, status],
      );
    await session(finished1, course, mod, teacher, -10, 'finalizada');
    await session(finished2, course, mod, teacher, -7, 'finalizada');
    await session(finished3, course, mod, teacher, -3, 'finalizada');
    await session(cancelled, course, mod, teacher, -5, 'cancelada');
    await session(future, course, mod, teacher, 2, 'programada');
    await session(
      foreignSession,
      otherCourse,
      otherMod,
      otherTeacher,
      -4,
      'finalizada',
    );
  });

  afterAll(async () => {
    try {
      if (db) await db.query('ROLLBACK').finally(() => db.end());
    } finally {
      await module?.close();
    }
  });

  it('el docente registra en lote y la falta justificada no penaliza', async () => {
    const detail = await service.save(
      teacherUser,
      course,
      finished1,
      'docente',
      records(
        { studentId: s1, state: 'presente' },
        {
          studentId: s2,
          state: 'justificado',
          justification: 'Certificado médico',
        },
      ),
    );
    expect(detail.session).toMatchObject({
      present: 1,
      justified: 1,
      absent: 0,
      recorded: 2,
      percent: 100,
      pendingRegistration: false,
    });
    expect(detail.students).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          studentId: s1,
          state: 'presente',
          source: 'manual',
        }),
        expect.objectContaining({
          studentId: s2,
          state: 'justificado',
          justification: 'Certificado médico',
        }),
      ]),
    );
    const stored = await db.query(
      'SELECT fuente,verificado_por FROM lms.asistencias WHERE sesion_id=$1 AND usuario_id=$2',
      [finished1, s1],
    );
    expect(stored.rows[0]).toEqual({
      fuente: 'manual',
      verificado_por: teacher,
    });
  });

  it('un nuevo registro reemplaza el anterior y quita la justificación', async () => {
    await service.save(
      teacherUser,
      course,
      finished2,
      'docente',
      records(
        {
          studentId: s1,
          state: 'justificado',
          justification: 'Representación deportiva universitaria',
        },
        { studentId: s2, state: 'ausente' },
      ),
    );
    const detail = await service.save(
      adminUser,
      course,
      finished2,
      'administrador',
      records({ studentId: s1, state: 'tarde' }),
    );
    expect(detail.students.find((s) => s.studentId === s1)).toMatchObject({
      state: 'tarde',
      justification: null,
    });
    expect(detail.session).toMatchObject({ late: 1, absent: 1, percent: 50 });
  });

  it('lista las clases con resumen y marca la finalizada sin registro', async () => {
    const sessions = await service.sessions(teacherUser, course, 'docente');
    expect(sessions.map((s) => s.id)).toEqual([
      future,
      finished3,
      cancelled,
      finished2,
      finished1,
    ]);
    const byId = new Map(sessions.map((s) => [s.id, s]));
    expect(byId.get(finished3)).toMatchObject({
      pendingRegistration: true,
      percent: null,
      absent: 2,
      editable: true,
    });
    expect(byId.get(cancelled)?.editable).toBe(false);
    expect(byId.get(future)?.editable).toBe(false);
  });

  it('el estudiante ve solo lo suyo con la regla única de porcentaje', async () => {
    const mine = await service.mine(studentUser(s1));
    const main = mine.courses.find((c) => c.courseId === course)!;
    // presente + tarde = 2 sobre 3 finalizadas; la tercera sin registro cuenta como ausencia.
    expect(main).toMatchObject({
      finished: 3,
      present: 1,
      late: 1,
      absent: 1,
      justified: 0,
      percent: 66.7,
    });
    expect(main.sessions.map((s) => [s.state, s.recorded])).toEqual([
      ['presente', true],
      ['tarde', true],
      ['ausente', false],
    ]);
    expect(mine.courses.find((c) => c.courseId === emptyCourse)).toMatchObject({
      finished: 0,
      percent: null,
      sessions: [],
    });
    expect(mine.overall).toMatchObject({ finished: 3, percent: 66.7 });
    expect(mine.courses.map((c) => c.courseId)).not.toContain(otherCourse);

    const second = await service.mine(studentUser(s2));
    expect(second.courses[0]).toMatchObject({
      justified: 1,
      absent: 2,
      percent: 0,
    });
    expect(
      (await service.mine(studentUser(outsider))).overall.percent,
    ).toBeNull();
  });

  it('progreso usa la misma regla y expone las justificadas', async () => {
    const page = await progress.list(
      teacherUser,
      Object.assign(new ProgressQuery(), { role: 'docente', courseId: course }),
    );
    const row = page.items.find((r) => r.student.startsWith('Persona 4'))!;
    expect(row).toMatchObject({
      attendedClasses: 0,
      finishedClasses: 3,
      justifiedClasses: 1,
    });
  });

  it('rechaza a otro docente, a un estudiante y una clase de otra materia (BOLA)', async () => {
    await expect(
      service.sessions(otherTeacherUser, course, 'docente'),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      service.save(
        otherTeacherUser,
        course,
        finished3,
        'docente',
        records({ studentId: s1, state: 'presente' }),
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      service.session(studentUser(s1), course, finished1, 'docente'),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(service.mine(teacherUser)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    await expect(
      service.session(teacherUser, course, foreignSession, 'docente'),
    ).rejects.toMatchObject({
      response: { code: 'ATTENDANCE_SESSION_NOT_FOUND' },
    });
  });

  it('rechaza estudiantes sin matrícula activa sin guardar nada', async () => {
    await expect(
      service.save(
        teacherUser,
        course,
        finished3,
        'docente',
        records(
          { studentId: s1, state: 'presente' },
          { studentId: outsider, state: 'presente' },
        ),
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    const rows = await db.query(
      'SELECT count(*)::int AS n FROM lms.asistencias WHERE sesion_id=$1',
      [finished3],
    );
    expect(rows.rows[0].n).toBe(0);
  });

  it('no registra en clases canceladas ni programadas a futuro', async () => {
    const one = records({ studentId: s1, state: 'presente' });
    await expect(
      service.save(teacherUser, course, cancelled, 'docente', one),
    ).rejects.toMatchObject({
      response: { code: 'ATTENDANCE_SESSION_CANCELLED' },
    });
    await expect(
      service.save(teacherUser, course, future, 'docente', one),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('la base exige justificación solo en justificado', async () => {
    for (const [estado, justificacion] of [
      ['justificado', null],
      ['justificado', '   '],
      ['presente', 'No corresponde'],
      ['otro', null],
    ]) {
      await db.query('SAVEPOINT attendance_check');
      await expect(
        db.query(
          "INSERT INTO lms.asistencias(sesion_id,usuario_id,tipo,fuente,verificado_por,estado,justificacion) VALUES($1,$2,'estudiante','manual',$3,$4,$5)",
          [finished3, s2, teacher, estado, justificacion],
        ),
      ).rejects.toThrow(/violates check constraint/);
      await db.query('ROLLBACK TO SAVEPOINT attendance_check');
    }
  });
});
