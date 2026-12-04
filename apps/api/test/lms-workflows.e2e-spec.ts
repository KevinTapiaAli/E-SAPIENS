import { randomBytes, randomUUID } from 'node:crypto';
import { Client, type PoolClient } from 'pg';
import { ConfigModule, ConfigService } from '@nestjs/config';
import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import type { SessionUser } from '@esapiens/contracts';
import { DatabaseService } from '../src/infrastructure/database/database.service';
import { IdentityService } from '../src/modules/identity/identity.service';
import { TeachingService } from '../src/modules/academic/teaching.service';
import { PaymentsService } from '../src/modules/payments/payments.service';
import { CommerceService } from '../src/modules/academic/commerce.service';
import { EvaluationService } from '../src/modules/academic/evaluation.service';
import { CourseManagementService } from '../src/modules/academic/course-management.service';
import { ProgressService } from '../src/modules/academic/progress.service';
import { TeacherDeliveriesService } from '../src/modules/academic/teacher-deliveries.service';
import { EnrollmentService } from '../src/modules/academic/enrollment.service';
import { ClassroomService } from '../src/modules/academic/classroom.service';
import { EnrollmentRequestsQuery } from '../src/modules/academic/enrollment.dto';
import { testSessionJwt } from './session-fixture';

describe('LMS contra PostgreSQL: transacción aislada, sin HTTP ni cobros', () => {
  let client: Client;
  let commerce: CommerceService;
  let payments: PaymentsService;
  let evaluation: EvaluationService;
  let teaching: TeachingService;
  let management: CourseManagementService;
  let progress: ProgressService;
  let deliveries: TeacherDeliveriesService;
  let enrollment: EnrollmentService;
  let classroom: ClassroomService;
  const course = randomUUID(),
    moduleId = randomUUID(),
    category = randomUUID();
  const session = (role: string, permissions: string[]) =>
    ({
      id: randomUUID(),
      roles: [role],
      permissions,
      timeZone: 'America/La_Paz',
    }) as SessionUser;
  const admin = session('administrador_general', [
    'commerce.manage',
    'academic.read',
    'academic.edit',
    'academic.enroll',
  ]);
  const teacher = session('docente', [
    'teaching.manage',
    'teaching.enroll',
    'dashboard.teacher',
  ]);
  const study = ['classroom.study', 'dashboard.student'];
  const student = session('estudiante', study);
  const outsider = session('estudiante', study);
  const learner = session('estudiante', study);
  const marker = 'lms-test-' + randomUUID();
  beforeAll(async () => {
    await ConfigModule.forRoot({ envFilePath: ['../../.env', '.env'] });
    const url = new URL(process.env.DATABASE_URL ?? 'invalid:');
    if (
      process.env.NODE_ENV === 'production' ||
      !['local', 'test'].includes(process.env.APP_ENV ?? '') ||
      !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ||
      !(
        ['/esapiens', '/esapiens_test'].includes(url.pathname) ||
        (url.pathname === '/esapiens_demo_local' && url.port === '55433')
      )
    )
      throw new Error(
        'Esta prueba exige una base local/test o esapiens_demo_local en el puerto 55433.',
      );
    client = new Client({
      connectionString: url.toString(),
      connectionTimeoutMillis: 3000,
      statement_timeout: 5000,
      lock_timeout: 1000,
    });
    await client.connect();
    await client.query('BEGIN');
    const db = {
      query: (sql: string, params: unknown[] = []) => client.query(sql, params),
      transaction: async <T>(work: (c: PoolClient) => Promise<T>) => {
        await client.query('SAVEPOINT lms_operation');
        try {
          const result = await work(client as unknown as PoolClient);
          await client.query('RELEASE SAVEPOINT lms_operation');
          return result;
        } catch (error) {
          await client.query('ROLLBACK TO SAVEPOINT lms_operation');
          await client.query('RELEASE SAVEPOINT lms_operation');
          throw error;
        }
      },
    } as unknown as DatabaseService;
    const identity = new IdentityService(db, testSessionJwt());
    teaching = new TeachingService(db, identity);
    progress = new ProgressService(db, identity);
    deliveries = new TeacherDeliveriesService(db, identity);
    enrollment = new EnrollmentService(db, identity);
    classroom = new ClassroomService(db, identity);
    management = new CourseManagementService(db, identity);
    commerce = new CommerceService(
      db,
      identity,
      new ConfigService({
        PAYMENT_INSTRUCTIONS: 'Solo prueba aislada; no realizar pagos.',
      }),
    );
    payments = new PaymentsService(
      db,
      identity,
      new ConfigService({ PAYMENT_INSTRUCTIONS: 'Isolated test only' }),
    );
    evaluation = new EvaluationService(db, identity, teaching);
    for (const [index, user] of [
      admin,
      teacher,
      student,
      outsider,
      learner,
    ].entries()) {
      await client.query(
        `INSERT INTO lms.usuarios(id,email,username,nombres,apellidos,password_hash,estado,aprobado_en)
        VALUES($1,$2,$3,'Prueba','LMS',$4,'aprobado',now())`,
        [
          user.id,
          `${marker}-${index}@example.test`,
          `${marker}-${index}`,
          randomBytes(48).toString('hex'),
        ],
      );
      await client.query(
        'INSERT INTO lms.usuario_roles(usuario_id,rol_id) SELECT $1,id FROM lms.roles WHERE codigo=$2',
        [user.id, user.roles[0]],
      );
    }
    await client.query(
      'INSERT INTO lms.categorias_curso(id,nombre,slug) VALUES($1,$2,$2)',
      [category, marker],
    );
    await client.query(
      `INSERT INTO lms.cursos(id,categoria_id,titulo,slug,descripcion,objetivos,nivel,duracion_horas,estado,creado_por,aprobado_por,aprobado_en)
      VALUES($1,$2,$3,$3,'Prueba aislada','Validar transacciones','Inicial',10,'publicado',$4,$4,now())`,
      [course, category, marker, admin.id],
    );
    await client.query(
      "INSERT INTO lms.modulos(id,curso_id,titulo,descripcion,orden,publicado) VALUES($1,$2,'Módulo de prueba','Prueba',1,true)",
      [moduleId, course],
    );
    await client.query(
      "INSERT INTO lms.perfiles_docentes(usuario_id,especialidad) VALUES($1,'Prueba LMS')",
      [teacher.id],
    );
    await client.query(
      'INSERT INTO lms.curso_docentes(curso_id,docente_id) VALUES($1,$2)',
      [course, teacher.id],
    );
  });
  afterAll(async () => {
    if (client) {
      await client.query('ROLLBACK').catch(() => undefined);
      await client.end();
    }
  });

  it('payments: receipt, rejection/retry, confirmation, access and authorization against PostgreSQL', async () => {
    await client.query('SAVEPOINT payment_flow');
    try {
      const plan = await commerce.createPlan(admin, {
        courseId: course,
        name: 'Isolated receipt test',
        price: '100.00',
        currency: 'BOB',
        days: 30,
      });
      const orderId = randomUUID();
      await payments.createOrder(student, {
        planId: plan.id,
        operationId: orderId,
      });
      await payments.createOrder(student, {
        planId: plan.id,
        operationId: orderId,
      });
      const bytes = Buffer.concat([
        Buffer.from('%PDF-1.4\n'),
        Buffer.alloc(120000, 32),
      ]);
      const receipt = {
        reference: marker + '-receipt',
        method: 'transferencia' as const,
        receiptFilename: 'test.pdf',
        receiptMimeType: 'application/pdf' as const,
        receiptBase64: bytes.toString('base64'),
      };
      await expect(
        payments.submitReceipt(outsider, orderId, receipt),
      ).rejects.toBeInstanceOf(NotFoundException);
      const first = await payments.submitReceipt(student, orderId, receipt);
      expect(
        (await payments.submitReceipt(student, orderId, receipt)).paymentId,
      ).toBe(first.paymentId);
      expect(
        (await payments.downloadReceipt(student, first.paymentId)).data,
      ).toEqual(bytes);
      expect(
        (await payments.downloadReceipt(admin, first.paymentId)).data,
      ).toEqual(bytes);
      const director = { ...admin, roles: ['administrador'] } as SessionUser;
      for (const user of [outsider, teacher, director]) {
        await expect(
          payments.downloadReceipt(user, first.paymentId),
        ).rejects.toBeInstanceOf(ForbiddenException);
        await expect(
          payments.reviewTransfer(user, first.paymentId, {
            decision: 'confirmar',
          }),
        ).rejects.toBeInstanceOf(ForbiddenException);
      }
      await expect(
        payments.reviewTransfer({ ...admin, id: student.id }, first.paymentId, {
          decision: 'confirmar',
        }),
      ).rejects.toBeInstanceOf(ForbiddenException);
      const otherOrder = randomUUID();
      await payments.createOrder(outsider, {
        planId: plan.id,
        operationId: otherOrder,
      });
      await expect(
        payments.submitReceipt(outsider, otherOrder, receipt),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(
        (
          await client.query(
            'SELECT count(*)::int AS n FROM lms.pagos WHERE orden_id=$1',
            [otherOrder],
          )
        ).rows[0].n,
      ).toBe(0);
      await payments.reviewTransfer(admin, first.paymentId, {
        decision: 'rechazar',
        reason: 'Test rejection',
      });
      const retry = await payments.submitReceipt(student, orderId, {
        ...receipt,
        reference: marker + '-retry',
      });
      expect(
        (
          await client.query(
            'SELECT lms.puede_acceder_modulo($1,$2) AS allowed',
            [student.id, moduleId],
          )
        ).rows[0].allowed,
      ).toBe(false);
      await payments.reviewTransfer(admin, retry.paymentId, {
        decision: 'confirmar',
      });
      await payments.reviewTransfer(admin, retry.paymentId, {
        decision: 'confirmar',
      });
      expect(
        (
          await client.query(
            'SELECT lms.puede_acceder_modulo($1,$2) AS allowed',
            [student.id, moduleId],
          )
        ).rows[0].allowed,
      ).toBe(true);
      expect(await payments.listByUser(student)).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ orderId, paymentStatus: 'confirmado' }),
        ]),
      );
      expect(await payments.listPendingReviews(admin)).not.toEqual(
        expect.arrayContaining([
          expect.objectContaining({ id: retry.paymentId }),
        ]),
      );
      await expect(
        payments.submitReceipt(student, orderId, receipt),
      ).rejects.toBeInstanceOf(ConflictException);
    } finally {
      await client.query('ROLLBACK TO SAVEPOINT payment_flow');
      await client.query('RELEASE SAVEPOINT payment_flow');
    }
  });

  it('publica un temario completo y protege la revisión y requisitos de materias matriculadas', async () => {
    const draft = {
      title: 'Materia editable de prueba',
      category: marker + '-edicion',
      description: 'Descripción académica para la prueba',
      objectives: 'Preparar un temario completo',
      level: 'Inicial',
      durationHours: 10,
      status: 'borrador',
      requireLessons: true,
      exam: 'presentar',
      reason: 'Validación académica aislada',
    };
    await expect(
      management.create(admin, { ...draft, status: 'publicado' }),
    ).rejects.toBeInstanceOf(ConflictException);
    const { courseId } = await management.create(admin, draft);
    const original = await management.read(admin, courseId);
    expect(original.status).toBe('borrador');
    await expect(
      management.save(admin, courseId, {
        ...draft,
        status: 'publicado',
        revision: original.revision,
      }),
    ).rejects.toThrow('Publica al menos un módulo');
    await expect(management.read(teacher, courseId)).rejects.toBeInstanceOf(
      ForbiddenException,
    );

    const moduleInput = {
      title: 'Módulo uno',
      description: 'Contenido del módulo',
      order: 1,
      published: true,
      reason: draft.reason,
    };
    await management.module(admin, courseId, null, moduleInput);
    await expect(
      management.module(admin, courseId, null, moduleInput),
    ).rejects.toThrow('posición');
    const module = (await management.read(admin, courseId)).modules[0];
    await management.module(admin, courseId, module.id, {
      ...moduleInput,
      revision: module.revision,
      title: 'Módulo revisado',
    });
    const lesson = {
      title: 'Lectura inicial',
      type: 'lectura',
      content: 'Contenido de prueba',
      order: 1,
      durationMinutes: 20,
      published: true,
      required: true,
      reason: draft.reason,
    };
    await expect(
      management.lesson(admin, courseId, module.id, null, {
        ...lesson,
        content: ' ',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    await expect(
      management.lesson(admin, courseId, module.id, null, {
        ...lesson,
        type: 'enlace',
        content: 'http://example.test',
      }),
    ).rejects.toThrow('HTTPS');
    await management.lesson(admin, courseId, module.id, null, lesson);
    const updated = await management.read(admin, courseId);
    expect(updated.modules[0].lessons[0].content).toBeNull();
    const item = updated.modules[0].lessons[0];
    const detail = await management.readLesson(admin, courseId, item.id);
    expect(detail.lesson.content).toBe(lesson.content);
    await management.lesson(admin, courseId, module.id, item.id, {
      ...lesson,
      revision: item.revision,
      content: 'Contenido revisado',
    });
    await expect(
      management.save(admin, courseId, { ...draft, revision: -1 }),
    ).rejects.toThrow('Recarga');
    await management.save(admin, courseId, {
      ...draft,
      status: 'publicado',
      revision: (await management.read(admin, courseId)).revision,
    });
    const enrollment = await client.query<{ id: string }>(
      'INSERT INTO lms.inscripciones(estudiante_id,curso_id) VALUES($1,$2) RETURNING id',
      [student.id, courseId],
    );
    const published = await management.read(admin, courseId);
    expect(published).toMatchObject({ enrolled: true, status: 'publicado' });
    expect(await progress.studentHome(student)).toEqual({
      courses: [
        {
          courseId,
          course: draft.title,
          completedLessons: 0,
          totalLessons: 1,
          percent: 0,
          stage: 'sin_iniciar',
        },
      ],
      nextLesson: null,
      grades: [],
    });
    await expect(
      management.save(admin, courseId, {
        ...draft,
        status: 'publicado',
        exam: 'ninguno',
        revision: published.revision,
      }),
    ).rejects.toThrow('ya tiene matrículas');
    await expect(
      management.module(admin, courseId, null, {
        ...moduleInput,
        order: 2,
      }),
    ).rejects.toThrow('ya tiene matrículas');
    await management.enrollmentState(admin, enrollment.rows[0].id, {
      status: 'suspendida',
      expectedStatus: 'activa',
      reason: draft.reason,
    });
    expect((await progress.studentHome(student)).courses).toEqual([]);
    await expect(
      management.enrollmentState(admin, enrollment.rows[0].id, {
        status: 'cancelada',
        expectedStatus: 'activa',
        reason: draft.reason,
      }),
    ).rejects.toThrow('La matrícula cambió');
  });

  it('conserva intentos, notas y retroalimentación al reintentar operaciones de aula', async () => {
    const plan = await commerce.createPlan(admin, {
      courseId: course,
      name: 'Acceso de prueba para tareas',
      price: '100.00',
      currency: 'BOB',
      days: 30,
    });
    const orderId = randomUUID();
    await commerce.order(learner, { planId: plan.id, operationId: orderId });
    await commerce.report(learner, orderId, {
      method: 'transferencia',
      reference: marker + '-tarea',
    });
    const payment = await client.query<{ id: string }>(
      'SELECT id FROM lms.pagos WHERE orden_id=$1',
      [orderId],
    );
    await commerce.review(admin, payment.rows[0].id, {
      decision: 'confirmar',
      reason: 'Prueba de acceso para tareas',
    });

    await teaching.saveMaterial(teacher, course, null, {
      moduleId,
      title: 'Apoyo de la tarea',
      kind: 'apoyo',
      content: 'Lee el material.',
      url: '',
      published: true,
    });
    expect(
      (
        await teaching.materials(learner, course, {
          role: 'estudiante',
          limit: 5,
        })
      ).items,
    ).toEqual([expect.objectContaining({ title: 'Apoyo de la tarea' })]);

    const task = {
      moduleId,
      title: 'Trabajo de prueba',
      instructions: 'Presenta el resultado escrito.',
      dueAt: new Date(Date.now() + 86_400_000).toISOString(),
      allowLate: false,
      maxSubmissions: 1,
      published: true,
    };
    await expect(
      teaching.saveTask(teacher, course, null, {
        ...task,
        dueAt: '2026-12-01T16:00:00',
      }),
    ).rejects.toThrow('zona horaria');
    await teaching.saveTask(teacher, course, null, task);
    const [listed] = (
      await teaching.tasks(learner, course, { role: 'estudiante', limit: 5 })
    ).items;
    expect(listed.title).toBe(task.title);
    const submission = {
      operationId: randomUUID(),
      text: 'Solución de prueba',
      comment: '',
      url: '',
    };
    await expect(
      teaching.submit(teacher, course, listed.id, submission),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await teaching.submit(learner, course, listed.id, submission);
    await teaching.submit(learner, course, listed.id, submission);
    await expect(
      teaching.submit(learner, course, listed.id, {
        ...submission,
        text: 'Otro texto con el mismo identificador',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    await expect(
      teaching.submit(learner, course, listed.id, {
        ...submission,
        operationId: randomUUID(),
      }),
    ).rejects.toThrow('todos los intentos');
    const before = await teaching.submissions(teacher, course, listed.id, {
      role: 'docente',
      limit: 5,
    });
    expect(before.items).toHaveLength(1);
    const submissionId = before.items[0].id;
    const grade = {
      expectedGrade: null,
      grade: 84,
      reason: 'Solución correcta',
    };
    await teaching.grade(teacher, course, listed.id, submissionId, grade);
    await expect(
      teaching.grade(teacher, course, listed.id, submissionId, grade),
    ).rejects.toThrow('La nota cambió');
    const feedback = {
      operationId: randomUUID(),
      comment: 'Amplía la explicación final.',
    };
    await teaching.feedback(teacher, course, listed.id, submissionId, feedback);
    await teaching.feedback(teacher, course, listed.id, submissionId, feedback);
    const after = await teaching.submissions(learner, course, listed.id, {
      role: 'estudiante',
      limit: 5,
    });
    expect(after.items).toEqual([
      expect.objectContaining({
        grade: 84,
        attempt: 1,
        feedback: expect.arrayContaining([
          expect.objectContaining({ comment: feedback.comment }),
        ]),
      }),
    ]);
    expect(after.items[0].feedback).toHaveLength(2);
    expect((await progress.studentHome(learner, course)).grades).toEqual([
      expect.objectContaining({
        activityId: listed.id,
        title: task.title,
        kind: 'tarea',
        score: 84,
        scale: 100,
        gradedAt: expect.any(String),
      }),
    ]);
    expect(await progress.studentHome(learner, randomUUID())).toEqual({
      courses: [],
      grades: [],
      nextLesson: null,
    });
    await expect(progress.studentHome(teacher)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    const period = {
      courseId: course,
      from: '2026-01-03',
      to: '2026-01-03',
      page: 1,
    };
    // 23:00 del día 3 en la zona del docente. Una nota cero cuenta como calificada.
    await teaching.grade(teacher, course, listed.id, submissionId, {
      expectedGrade: 84,
      grade: 0,
      reason: 'Validar nota cero en el informe',
    });
    await client.query(
      'UPDATE lms.entregas_tarea SET entregado_en=$2 WHERE id=$1',
      [submissionId, '2026-01-04T03:00:00Z'],
    );
    const report = await deliveries.report(teacher, period);
    expect(report.counts).toEqual([
      expect.objectContaining({ pending: 0, graded: 1 }),
    ]);
    expect(report.rows).toEqual([
      expect.objectContaining({ id: submissionId, grade: 0, attempt: 1 }),
    ]);
    expect(await deliveries.export(teacher, period)).toEqual(report.rows);
    expect(
      (
        await teaching.submissions(teacher, course, listed.id, {
          role: 'docente',
          limit: 8,
          submissionId,
        })
      ).items.map((item) => item.id),
    ).toEqual([submissionId]);

    await teaching.saveTask(teacher, course, listed.id, {
      ...task,
      revision: listed.revision,
      maxSubmissions: 2,
    });
    await teaching.submit(learner, course, listed.id, {
      ...submission,
      operationId: randomUUID(),
    });
    await client.query(
      'UPDATE lms.entregas_tarea SET entregado_en=$2 WHERE tarea_id=$1 AND numero=2',
      [listed.id, '2026-01-04T04:30:00Z'],
    );
    expect((await deliveries.report(teacher, period)).total).toBe(0);
    const nextDay = { ...period, from: '2026-01-04', to: '2026-01-04' };
    const nextReport = await deliveries.report(teacher, nextDay);
    expect(nextReport.counts).toEqual([
      expect.objectContaining({ pending: 1, graded: 0 }),
    ]);
    expect(nextReport.rows).toEqual([
      expect.objectContaining({ grade: null, attempt: 2 }),
    ]);
    expect(await deliveries.export(teacher, nextDay)).toEqual(nextReport.rows);
    const roster = await progress.list(teacher, {
      role: 'docente',
      courseId: course,
      limit: 12,
      q: `${marker}-4@example.test`,
      state: 'activa',
      stage: 'todos',
    });
    expect(roster.items).toHaveLength(1);
    await expect(
      deliveries.report(teacher, { ...period, courseId: randomUUID() }),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(deliveries.export(learner, period)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });
  it('compra pendiente → revisión → acceso → examen → nota, con propiedad e idempotencia', async () => {
    await expect(
      commerce.pending({ ...admin, roles: ['administrador'] }, { limit: 24 }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    const plan = await commerce.createPlan(admin, {
      courseId: course,
      name: 'Plan de prueba aislado',
      price: '100.00',
      currency: 'BOB',
      days: 30,
    });
    expect((await commerce.plans(student, { limit: 24 })).items).toBeInstanceOf(
      Array,
    );
    const byCourse = { limit: 24, courseId: course };
    const publishedPlans = await commerce.publishedPlans(admin, byCourse);
    expect(publishedPlans.items).toContainEqual(
      expect.objectContaining({
        id: plan.id,
        name: 'Plan de prueba aislado',
        price: '100.00',
        currency: 'BOB',
        days: 30,
      }),
    );
    expect(publishedPlans.items).toEqual(
      (await commerce.plans(student, byCourse)).items,
    );
    expect(publishedPlans).not.toHaveProperty('instructions');
    for (const unauthorized of [
      student,
      { ...admin, roles: ['administrador'] } as SessionUser,
      { ...admin, permissions: ['academic.read'] },
    ]) {
      await expect(
        commerce.publishedPlans(unauthorized, byCourse),
      ).rejects.toBeInstanceOf(ForbiddenException);
    }
    const orderId = randomUUID();
    await expect(
      commerce.order(student, {
        planId: plan.id,
        operationId: orderId,
        expectedPrice: '99.00',
        expectedCurrency: 'BOB',
      }),
    ).rejects.toMatchObject({ response: { code: 'PLAN_PRICE_CHANGED' } });
    await commerce.order(student, {
      planId: plan.id,
      operationId: orderId,
      expectedPrice: '100.00',
      expectedCurrency: 'BOB',
    });
    await commerce.order(student, { planId: plan.id, operationId: orderId });
    await client.query(
      'UPDATE lms.planes_acceso SET precio=135,dias_acceso=60 WHERE id=$1',
      [plan.id],
    );
    expect(
      (await commerce.orders(student, { limit: 12, courseId: course })).items,
    ).toContainEqual(
      expect.objectContaining({
        id: orderId,
        total: '100.00',
        description: 'Plan de prueba aislado',
        planDetails: [{ name: 'Plan de prueba aislado', days: 30 }],
        courses: [marker],
      }),
    );
    expect(
      (
        await client.query(
          'SELECT count(*)::int AS n FROM lms.ordenes WHERE id=$1',
          [orderId],
        )
      ).rows[0].n,
    ).toBe(1);
    await expect(
      commerce.report(outsider, orderId, { method: 'qr', reference: marker }),
    ).rejects.toBeInstanceOf(NotFoundException);
    await commerce.report(student, orderId, {
      method: 'transferencia',
      reference: marker,
    });
    await commerce.report(student, orderId, {
      method: 'transferencia',
      reference: marker,
    });
    expect(
      (
        await client.query(
          'SELECT count(*)::int AS n FROM lms.pagos WHERE orden_id=$1',
          [orderId],
        )
      ).rows[0].n,
    ).toBe(1);
    expect(
      (
        await client.query(
          'SELECT lms.puede_acceder_modulo($1,$2) AS allowed',
          [student.id, moduleId],
        )
      ).rows[0].allowed,
    ).toBe(false);
    const payment = (
      await client.query('SELECT id FROM lms.pagos WHERE orden_id=$1', [
        orderId,
      ])
    ).rows[0].id;
    await commerce.review(admin, payment, {
      decision: 'confirmar',
      reason: 'Validación transaccional aislada; no es un ingreso real.',
    });
    await commerce.review(admin, payment, {
      decision: 'confirmar',
      reason: 'Repetición idempotente de prueba.',
    });
    expect(
      (
        await client.query(
          'SELECT lms.puede_acceder_modulo($1,$2) AS allowed',
          [student.id, moduleId],
        )
      ).rows[0].allowed,
    ).toBe(true);
    const count = await client.query(
      'SELECT count(*)::int AS n FROM lms.accesos_modulo a JOIN lms.inscripciones i ON i.id=a.inscripcion_id WHERE i.estudiante_id=$1 AND a.modulo_id=$2',
      [student.id, moduleId],
    );
    expect(count.rows[0].n).toBe(1);
    expect((await commerce.orders(student, { limit: 24 })).items).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: orderId,
          total: '100.00',
          status: 'pagada',
        }),
      ]),
    );
    const exam = await evaluation.create(teacher, course, {
      moduleId,
      title: 'Evaluación de prueba',
      minutes: 30,
      attempts: 2,
      passingScore: 60,
      questions: [
        {
          text: '¿Qué protocolo cifra HTTP?',
          options: ['HTTP', 'HTTPS'],
          correctIndex: 1,
        },
      ],
    });
    await expect(
      evaluation.start(outsider, course, exam.id),
    ).rejects.toBeInstanceOf(NotFoundException);
    const attempt = await evaluation.start(student, course, exam.id);
    expect((await evaluation.start(student, course, exam.id)).id).toBe(
      attempt.id,
    );
    expect(JSON.stringify(attempt)).not.toMatch(/es_correcta|correctIndex/);
    const ongoing = await evaluation.list(student, course, {
      role: 'estudiante',
      limit: 12,
    });
    expect(ongoing.items).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: exam.id,
          usedAttempts: 1,
          latestStatus: 'en_curso',
          activeExpiresAt: expect.any(Date),
        }),
      ]),
    );
    expect(JSON.stringify(ongoing)).not.toMatch(
      /es_correcta|correctIndex|opciones_pregunta/,
    );
    const question = attempt.questions[0];
    const result = await evaluation.submit(
      student,
      course,
      exam.id,
      attempt.id,
      {
        answers: [
          { questionId: question.id, optionId: question.options[1].id },
        ],
      },
    );
    expect(result.score).toBe(100);
    const home = await progress.studentHome(student);
    expect(home.grades).toEqual([
      expect.objectContaining({
        activityId: exam.id,
        kind: 'evaluacion',
        score: 100,
        scale: 100,
        gradedAt: expect.any(String),
      }),
    ]);
    expect(await progress.studentHome(outsider)).toEqual({
      courses: [],
      nextLesson: null,
      grades: [],
    });
    const completed = await evaluation.list(student, course, {
      role: 'estudiante',
      limit: 12,
    });
    expect(completed.items).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: exam.id,
          usedAttempts: 1,
          latestStatus: 'calificado',
          activeExpiresAt: null,
          bestScore: 100,
        }),
      ]),
    );
    expect(
      (
        await evaluation.submit(student, course, exam.id, attempt.id, {
          answers: [],
        })
      ).score,
    ).toBe(100);
    await expect(
      evaluation.results(student, course, exam.id, {
        role: 'estudiante',
        limit: 12,
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(
      (
        await evaluation.results(teacher, course, exam.id, {
          role: 'docente',
          limit: 12,
        })
      ).items,
    ).toEqual(
      expect.arrayContaining([expect.objectContaining({ score: 100 })]),
    );
    expect(
      (
        await evaluation.list(student, course, {
          role: 'estudiante',
          limit: 12,
        })
      ).items,
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: exam.id, bestScore: 100 }),
      ]),
    );
    const expired = await evaluation.start(student, course, exam.id);
    await client.query(
      "UPDATE lms.intentos_evaluacion SET iniciado_en=now()-interval '31 minutes',vence_en=now()-interval '1 second' WHERE id=$1",
      [expired.id],
    );
    const expiredList = await evaluation.list(student, course, {
      role: 'estudiante',
      limit: 12,
    });
    expect(expiredList.items).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: exam.id,
          usedAttempts: 2,
          latestStatus: 'vencido',
          activeExpiresAt: null,
          bestScore: 100,
        }),
      ]),
    );
    const expiredResults = await evaluation.results(teacher, course, exam.id, {
      role: 'docente',
      limit: 12,
    });
    expect(expiredResults.items).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: expired.id,
          status: 'vencido',
          submittedAt: null,
          score: null,
        }),
      ]),
    );
  });

  it('reabre la misma solicitud, conserva el rechazo y exige revisar el intento vigente', async () => {
    await expect(enrollment.request(outsider, course)).resolves.toMatchObject({
      requestStatus: 'pendiente',
      message: 'Solicitud enviada',
    });
    await expect(enrollment.request(outsider, course)).resolves.toMatchObject({
      requestStatus: 'pendiente',
      message: 'Tu solicitud ya está registrada.',
    });
    const queue = Object.assign(new EnrollmentRequestsQuery(), {
      role: 'docente',
      courseId: course,
      state: 'pendiente',
    });
    const [original] = (await enrollment.requests(teacher, queue)).items;
    const reason = 'Falta de pago de la orden de prueba.';
    await enrollment.review(teacher, original.id, {
      decision: 'rechazar',
      reason,
      attempt: 1,
    });
    expect(
      (await enrollment.offerings(outsider, { limit: 12 })).items,
    ).toContainEqual(
      expect.objectContaining({
        id: course,
        requestStatus: 'rechazada',
        requestReason: reason,
      }),
    );
    await enrollment.request(outsider, course);
    expect((await enrollment.requests(teacher, queue)).items).toEqual([
      expect.objectContaining({
        id: original.id,
        attempt: 2,
        status: 'pendiente',
      }),
    ]);
    await expect(
      enrollment.review(teacher, original.id, {
        decision: 'aprobar',
        reason: 'Revisión anterior',
        attempt: 1,
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    await expect(
      enrollment.review(teacher, original.id, {
        decision: 'aprobar',
        reason: 'Revisada al volver a solicitar',
        attempt: 2,
      }),
    ).resolves.toEqual({
      message:
        'Matrícula creada. El acceso a los módulos se habilita con el pago verificado o la autorización de la administración.',
    });
    const history = await client.query(
      'SELECT intento,estado,motivo FROM lms.decisiones_solicitud_inscripcion WHERE solicitud_id=$1 ORDER BY intento',
      [original.id],
    );
    expect(history.rows).toEqual([
      { intento: 1, estado: 'rechazada', motivo: reason },
      {
        intento: 2,
        estado: 'aprobada',
        motivo: 'Revisada al volver a solicitar',
      },
    ]);
  });

  it('explica al recién inscrito qué módulo espera pago o autorización y conserva la regla secuencial', async () => {
    const pending =
      'Tu matrícula está activa. Este módulo se habilita cuando la administración verifique tu pago o lo autorice.';
    const fresh = await classroom.course(outsider, course);
    expect(fresh.enrollmentStatus).toBe('activa');
    expect(fresh.modules).toEqual([
      expect.objectContaining({
        id: moduleId,
        available: false,
        accessReason: pending,
      }),
    ]);
    await expect(
      teaching.materials(outsider, course, {
        role: 'estudiante',
        limit: 24,
      }),
    ).resolves.toMatchObject({ items: [] });
    await client.query('SAVEPOINT recien_inscrito');
    try {
      const next = randomUUID();
      await client.query(
        "INSERT INTO lms.modulos(id,curso_id,titulo,descripcion,orden,publicado) VALUES($1,$2,'Módulo siguiente','Prueba',2,true)",
        [next, course],
      );
      await client.query(
        `INSERT INTO lms.accesos_modulo(inscripcion_id,curso_id,modulo_id,autorizado_por,motivo,desde,hasta)
         SELECT i.id,i.curso_id,m.id,$3,'Prueba de acceso',now()-interval '1 minute',now()+interval '1 day'
         FROM lms.inscripciones i JOIN lms.modulos m ON m.curso_id=i.curso_id
         WHERE i.estudiante_id=$1 AND i.curso_id=$2`,
        [outsider.id, course, admin.id],
      );
      const granted = await classroom.course(outsider, course);
      expect(granted.modules).toEqual([
        expect.objectContaining({ id: moduleId, available: true }),
        expect.objectContaining({
          id: next,
          available: false,
          accessReason:
            'Completa los módulos anteriores y sus requisitos académicos para continuar.',
        }),
      ]);
    } finally {
      await client.query('ROLLBACK TO SAVEPOINT recien_inscrito');
      await client.query('RELEASE SAVEPOINT recien_inscrito');
    }
  });

  it('comparte material y tarea sólo con la matrícula elegida y mantiene el plazo', async () => {
    await teaching.saveMaterial(teacher, course, null, {
      moduleId,
      title: 'Material individual',
      kind: 'apoyo',
      content: 'Recurso de prueba.',
      url: '',
      published: false,
    });
    await teaching.saveTask(teacher, course, null, {
      moduleId,
      title: 'Tarea individual vencida',
      instructions: 'Revisa el ejercicio.',
      dueAt: new Date(Date.now() - 86400000).toISOString(),
      allowLate: false,
      maxSubmissions: 2,
      published: false,
    });
    const context = await teaching.resourceAccess(teacher, course, {
      q: 'Prueba',
      resourceQ: 'individual',
    });
    expect(context.resources).toHaveLength(2);
    const recipient = await client.query<{ id: string }>(
      'SELECT id FROM lms.inscripciones WHERE estudiante_id=$1 AND curso_id=$2',
      [learner.id, course],
    );
    const enrollmentId = recipient.rows[0].id;
    const foreignTeacher = session('docente', ['teaching.manage']);
    for (const resource of context.resources) {
      const grant = {
        kind: resource.kind,
        resourceId: resource.id,
        enrollmentId,
      };
      expect(
        (await teaching.resourceAccess(teacher, course, grant)).selected,
      ).toMatchObject({
        moduleAvailable: true,
        published: false,
        individual: false,
      });
      await expect(
        teaching.grantResourceAccess(foreignTeacher, course, grant),
      ).rejects.toBeInstanceOf(NotFoundException);
      await expect(
        teaching.grantResourceAccess(teacher, course, {
          ...grant,
          enrollmentId: randomUUID(),
        }),
      ).rejects.toBeInstanceOf(NotFoundException);
      await teaching.grantResourceAccess(teacher, course, grant);
      await teaching.grantResourceAccess(teacher, course, grant);
      expect(
        (await teaching.resourceAccess(teacher, course, grant)).selected
          ?.individual,
      ).toBe(true);
    }
    const material = context.resources.find((row) => row.kind === 'material')!;
    const task = context.resources.find((row) => row.kind === 'tarea')!;
    const listing = { role: 'estudiante' as const, limit: 24 };
    expect(
      (await teaching.materials(learner, course, listing)).items.some(
        (row) => row.id === material.id,
      ),
    ).toBe(true);
    expect(
      (await teaching.materials(student, course, listing)).items.some(
        (row) => row.id === material.id,
      ),
    ).toBe(false);
    await expect(
      teaching.task(learner, course, task.id, 'estudiante'),
    ).resolves.toMatchObject({ id: task.id });
    await expect(
      teaching.task(student, course, task.id, 'estudiante'),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      teaching.submit(learner, course, task.id, {
        operationId: randomUUID(),
        text: 'Intento de prueba.',
        comment: '',
        url: '',
      }),
    ).rejects.toMatchObject({ response: { code: 'TASK_CLOSED' } });
  });
});
