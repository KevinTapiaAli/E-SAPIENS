import { createHash } from 'node:crypto';
import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import type { SessionUser } from '@esapiens/contracts';
import type { Request } from 'express';
import { RateLimitedException } from '../../common/http/rate-limited.exception';
import type { IdentityService } from '../identity/identity.service';
import type { IdentitySecurityService } from '../identity/identity-security.service';
import type { UserManagementService } from '../identity/user-management.service';
import type { AcademicWriteLimiter } from './academic-write-limiter';
import type { ClassroomService } from './classroom.service';
import { CommerceController } from './commerce.controller';
import type { CommerceService } from './commerce.service';
import type { CourseManagementService } from './course-management.service';
import { EnrollmentController } from './enrollment.controller';
import type { EnrollmentService } from './enrollment.service';
import { EvaluationController } from './evaluation.controller';
import type { EvaluationService } from './evaluation.service';
import { ManagementController } from './management.controller';
import { TeachingController } from './teaching.controller';
import type { TeachingService } from './teaching.service';

/**
 * Los controladores no deciden permisos de dominio: deben exigir origen en las
 * escrituras, autenticar la cookie y entregar al servicio el usuario de la
 * sesión, nunca datos de identidad del cliente.
 */
const session = { id: 'session-user', roles: ['docente'] } as SessionUser;
const C = '11111111-1111-4111-8111-111111111111';
const ID = '22222222-2222-4222-8222-222222222222';
const S = '33333333-3333-4333-8333-333333333333';
const dto = { from: 'body', userId: 'forged-user' };
const query = { role: 'docente' as const, q: 'texto' };

type Mocks = Record<string, Record<string, jest.Mock>>;
type Case = {
  name: string;
  call: (controller: never, req: Request) => Promise<unknown>;
  target: [service: string, method: string];
  args: unknown[];
  write: boolean;
};

function harness() {
  const security = {
    checkOrigin: jest.fn(),
    token: jest.fn().mockReturnValue('session-token'),
  };
  const identity = { authenticate: jest.fn().mockResolvedValue(session) };
  const limiter = { check: jest.fn().mockResolvedValue(undefined) };
  return { security, identity, limiter };
}

function services(spec: Record<string, string[]>): Mocks {
  return Object.fromEntries(
    Object.entries(spec).map(([service, methods]) => [
      service,
      Object.fromEntries(
        methods.map((method) => [
          method,
          jest.fn().mockResolvedValue({ handledBy: `${service}.${method}` }),
        ]),
      ),
    ]),
  );
}

function methodsOf(cases: Case[]) {
  const spec: Record<string, string[]> = {};
  for (const { target } of cases) (spec[target[0]] ??= []).push(target[1]);
  return spec;
}

function describeController(
  title: string,
  cases: Case[],
  build: (
    mocks: Mocks,
    deps: ReturnType<typeof harness>,
  ) => Record<string, unknown>,
  options: { limited?: boolean; request?: Partial<Request> } = {},
) {
  describe(title, () => {
    const setup = () => {
      const deps = harness();
      const mocks = services(methodsOf(cases));
      const controller = build(mocks, deps) as never;
      const req = { headers: {}, ...options.request } as Request;
      return { deps, mocks, controller, req };
    };
    const writes = cases.filter((entry) => entry.write);
    const reads = cases.filter((entry) => !entry.write);

    it.each(cases.map((entry) => [entry.name, entry] as const))(
      '%s entrega al servicio el usuario de la sesión y los identificadores de la ruta',
      async (_name, entry) => {
        const { deps, mocks, controller, req } = setup();
        const [service, method] = entry.target;
        await expect(entry.call(controller, req)).resolves.toEqual({
          handledBy: `${service}.${method}`,
        });
        expect(deps.security.token).toHaveBeenCalledWith(req);
        expect(deps.identity.authenticate).toHaveBeenCalledWith(
          'session-token',
        );
        expect(mocks[service][method]).toHaveBeenCalledWith(
          session,
          ...entry.args,
        );
        expect(deps.security.checkOrigin).toHaveBeenCalledTimes(
          entry.write ? 1 : 0,
        );
      },
    );

    it.each(writes.map((entry) => [entry.name, entry] as const))(
      '%s rechaza un origen no permitido antes de autenticar o escribir',
      async (_name, entry) => {
        const { deps, mocks, controller, req } = setup();
        deps.security.checkOrigin.mockImplementation(() => {
          throw new ForbiddenException();
        });
        await expect(entry.call(controller, req)).rejects.toBeInstanceOf(
          ForbiddenException,
        );
        expect(deps.identity.authenticate).not.toHaveBeenCalled();
        expect(mocks[entry.target[0]][entry.target[1]]).not.toHaveBeenCalled();
      },
    );

    it.each(reads.map((entry) => [entry.name, entry] as const))(
      '%s sin sesión responde 401 y no consulta el servicio',
      async (_name, entry) => {
        const { deps, mocks, controller, req } = setup();
        deps.identity.authenticate.mockRejectedValue(
          new UnauthorizedException(),
        );
        await expect(entry.call(controller, req)).rejects.toBeInstanceOf(
          UnauthorizedException,
        );
        expect(mocks[entry.target[0]][entry.target[1]]).not.toHaveBeenCalled();
      },
    );

    if (options.limited) {
      it.each(writes.map((entry) => [entry.name, entry] as const))(
        '%s aplica el límite de escritura al usuario de la sesión',
        async (_name, entry) => {
          const { deps, mocks, controller, req } = setup();
          deps.limiter.check.mockRejectedValue(
            new RateLimitedException('Demasiadas operaciones.', 42),
          );
          await expect(entry.call(controller, req)).rejects.toMatchObject({
            status: 429,
            retryAfterSeconds: 42,
          });
          expect(deps.limiter.check).toHaveBeenCalledWith(session.id);
          expect(
            mocks[entry.target[0]][entry.target[1]],
          ).not.toHaveBeenCalled();
        },
      );

      it('las lecturas no consumen el límite de escritura', async () => {
        const { deps, controller, req } = setup();
        for (const entry of reads) await entry.call(controller, req);
        expect(deps.limiter.check).not.toHaveBeenCalled();
      });
    }
  });
}

describeController(
  'TeachingController',
  [
    {
      name: 'course',
      call: (c: TeachingController, r) => c.course(r, C, query as never),
      target: ['teaching', 'course'],
      args: [C, 'docente'],
      write: false,
    },
    {
      name: 'resourceAccess',
      call: (c: TeachingController, r) =>
        c.resourceAccess(r, C, query as never),
      target: ['teaching', 'resourceAccess'],
      args: [C, query],
      write: false,
    },
    {
      name: 'grantResourceAccess',
      call: (c: TeachingController, r) =>
        c.grantResourceAccess(r, C, dto as never),
      target: ['teaching', 'grantResourceAccess'],
      args: [C, dto],
      write: true,
    },
    {
      name: 'materials',
      call: (c: TeachingController, r) => c.materials(r, C, query as never),
      target: ['teaching', 'materials'],
      args: [C, query],
      write: false,
    },
    {
      name: 'createMaterial',
      call: (c: TeachingController, r) => c.createMaterial(r, C, dto as never),
      target: ['teaching', 'saveMaterial'],
      args: [C, null, dto],
      write: true,
    },
    {
      name: 'material',
      call: (c: TeachingController, r) => c.material(r, C, ID, dto as never),
      target: ['teaching', 'saveMaterial'],
      args: [C, ID, dto],
      write: true,
    },
    {
      name: 'tasks',
      call: (c: TeachingController, r) => c.tasks(r, C, query as never),
      target: ['teaching', 'tasks'],
      args: [C, query],
      write: false,
    },
    {
      name: 'task',
      call: (c: TeachingController, r) => c.task(r, C, ID, query as never),
      target: ['teaching', 'task'],
      args: [C, ID, 'docente'],
      write: false,
    },
    {
      name: 'createTask',
      call: (c: TeachingController, r) => c.createTask(r, C, dto as never),
      target: ['teaching', 'saveTask'],
      args: [C, null, dto],
      write: true,
    },
    {
      name: 'saveTask',
      call: (c: TeachingController, r) => c.saveTask(r, C, ID, dto as never),
      target: ['teaching', 'saveTask'],
      args: [C, ID, dto],
      write: true,
    },
    {
      name: 'submissions',
      call: (c: TeachingController, r) =>
        c.submissions(r, C, ID, query as never),
      target: ['teaching', 'submissions'],
      args: [C, ID, query],
      write: false,
    },
    {
      name: 'submit',
      call: (c: TeachingController, r) => c.submit(r, C, ID, dto as never),
      target: ['teaching', 'submit'],
      args: [C, ID, dto],
      write: true,
    },
    {
      name: 'grade',
      call: (c: TeachingController, r) => c.grade(r, C, ID, S, dto as never),
      target: ['teaching', 'grade'],
      args: [C, ID, S, dto],
      write: true,
    },
    {
      name: 'feedback',
      call: (c: TeachingController, r) => c.feedback(r, C, ID, S, dto as never),
      target: ['teaching', 'feedback'],
      args: [C, ID, S, dto],
      write: true,
    },
  ] as Case[],
  (m, d) =>
    new TeachingController(
      m.teaching as unknown as TeachingService,
      d.identity as unknown as IdentityService,
      d.security as unknown as IdentitySecurityService,
    ) as never,
);

describeController(
  'ManagementController',
  [
    {
      name: 'createUser',
      call: (c: ManagementController, r) => c.createUser(r, dto as never),
      target: ['people', 'create'],
      args: [dto],
      write: true,
    },
    {
      name: 'reviewTeacher',
      call: (c: ManagementController, r) =>
        c.reviewTeacher(r, ID, dto as never),
      target: ['people', 'reviewTeacher'],
      args: [ID, dto],
      write: true,
    },
    {
      name: 'userState',
      call: (c: ManagementController, r) => c.userState(r, ID, dto as never),
      target: ['people', 'state'],
      args: [ID, dto],
      write: true,
    },
    {
      name: 'read',
      call: (c: ManagementController, r) => c.read(r, C),
      target: ['courses', 'read'],
      args: [C],
      write: false,
    },
    {
      name: 'readLesson',
      call: (c: ManagementController, r) => c.readLesson(r, C, ID),
      target: ['courses', 'readLesson'],
      args: [C, ID],
      write: false,
    },
    {
      name: 'create',
      call: (c: ManagementController, r) => c.create(r, dto as never),
      target: ['courses', 'create'],
      args: [dto],
      write: true,
    },
    {
      name: 'save',
      call: (c: ManagementController, r) => c.save(r, C, dto as never),
      target: ['courses', 'save'],
      args: [C, dto],
      write: true,
    },
    {
      name: 'createModule',
      call: (c: ManagementController, r) => c.createModule(r, C, dto as never),
      target: ['courses', 'module'],
      args: [C, null, dto],
      write: true,
    },
    {
      name: 'saveModule',
      call: (c: ManagementController, r) =>
        c.saveModule(r, C, ID, dto as never),
      target: ['courses', 'module'],
      args: [C, ID, dto],
      write: true,
    },
    {
      name: 'createLesson',
      call: (c: ManagementController, r) =>
        c.createLesson(r, C, ID, dto as never),
      target: ['courses', 'lesson'],
      args: [C, ID, null, dto],
      write: true,
    },
    {
      name: 'saveLesson',
      call: (c: ManagementController, r) =>
        c.saveLesson(r, C, ID, S, dto as never),
      target: ['courses', 'lesson'],
      args: [C, ID, S, dto],
      write: true,
    },
    {
      name: 'enrollmentState',
      call: (c: ManagementController, r) =>
        c.enrollmentState(r, ID, dto as never),
      target: ['courses', 'enrollmentState'],
      args: [ID, dto],
      write: true,
    },
  ] as Case[],
  (m, d) =>
    new ManagementController(
      d.identity as unknown as IdentityService,
      d.security as unknown as IdentitySecurityService,
      m.courses as unknown as CourseManagementService,
      m.people as unknown as UserManagementService,
    ) as never,
);

const visitor = 'a'.repeat(64);
describeController(
  'EnrollmentController',
  [
    {
      name: 'offerings',
      call: (c: EnrollmentController, r) => c.offerings(r, query as never),
      target: ['enrollment', 'offerings'],
      args: [query],
      write: false,
    },
    {
      name: 'requests',
      call: (c: EnrollmentController, r) => c.requests(r, query as never),
      target: ['enrollment', 'requests'],
      args: [query],
      write: false,
    },
    {
      name: 'request',
      call: (c: EnrollmentController, r) =>
        c.request(r, { courseId: C } as never),
      target: ['enrollment', 'request'],
      // El identificador anónimo del visitante se guarda solo como digest.
      args: [C, createHash('sha256').update(visitor).digest('hex')],
      write: true,
    },
    {
      name: 'review',
      call: (c: EnrollmentController, r) => c.review(r, ID, dto as never),
      target: ['enrollment', 'review'],
      args: [ID, dto],
      write: true,
    },
    {
      name: 'access',
      call: (c: EnrollmentController, r) => c.access(r, ID, query as never),
      target: ['enrollment', 'access'],
      args: [ID, query],
      write: false,
    },
    {
      name: 'grant',
      call: (c: EnrollmentController, r) => c.grant(r, ID, dto as never),
      target: ['enrollment', 'grant'],
      args: [ID, dto],
      write: true,
    },
    {
      name: 'revoke',
      call: (c: EnrollmentController, r) => c.revoke(r, ID, S, dto as never),
      target: ['enrollment', 'revoke'],
      args: [ID, S, dto],
      write: true,
    },
    {
      name: 'classroom course',
      call: (c: EnrollmentController, r) => c.course(r, C),
      target: ['classroom', 'course'],
      args: [C],
      write: false,
    },
    {
      name: 'classroom lesson',
      call: (c: EnrollmentController, r) => c.lesson(r, C, ID),
      target: ['classroom', 'lesson'],
      args: [C, ID],
      write: false,
    },
    {
      name: 'complete',
      call: (c: EnrollmentController, r) => c.complete(r, C, ID),
      target: ['classroom', 'complete'],
      args: [C, ID],
      write: true,
    },
  ] as Case[],
  (m, d) =>
    new EnrollmentController(
      m.enrollment as unknown as EnrollmentService,
      m.classroom as unknown as ClassroomService,
      d.identity as unknown as IdentityService,
      d.security as unknown as IdentitySecurityService,
    ) as never,
  { request: { headers: { 'x-esapiens-visitor': visitor } } },
);

describeController(
  'CommerceController',
  [
    {
      name: 'plans',
      call: (c: CommerceController, r) => c.plans(r, query as never),
      target: ['service', 'plans'],
      args: [query],
      write: false,
    },
    {
      name: 'publishedPlans',
      call: (c: CommerceController, r) => c.publishedPlans(r, query as never),
      target: ['service', 'publishedPlans'],
      args: [query],
      write: false,
    },
    {
      name: 'plan',
      call: (c: CommerceController, r) => c.plan(r, dto as never),
      target: ['service', 'createPlan'],
      args: [dto],
      write: true,
    },
    {
      name: 'orders',
      call: (c: CommerceController, r) => c.orders(r, query as never),
      target: ['service', 'orders'],
      args: [query],
      write: false,
    },
    {
      name: 'order',
      call: (c: CommerceController, r) => c.order(r, dto as never),
      target: ['service', 'order'],
      args: [dto],
      write: true,
    },
    {
      name: 'report',
      call: (c: CommerceController, r) => c.report(r, ID, dto as never),
      target: ['service', 'report'],
      args: [ID, dto],
      write: true,
    },
    {
      name: 'pending',
      call: (c: CommerceController, r) => c.pending(r, query as never),
      target: ['service', 'pending'],
      args: [query],
      write: false,
    },
    {
      name: 'review',
      call: (c: CommerceController, r) => c.review(r, ID, dto as never),
      target: ['service', 'review'],
      args: [ID, dto],
      write: true,
    },
  ] as Case[],
  (m, d) =>
    new CommerceController(
      m.service as unknown as CommerceService,
      d.identity as unknown as IdentityService,
      d.security as unknown as IdentitySecurityService,
      d.limiter as unknown as AcademicWriteLimiter,
    ) as never,
  { limited: true },
);

describeController(
  'EvaluationController',
  [
    {
      name: 'list',
      call: (c: EvaluationController, r) => c.list(r, C, query as never),
      target: ['service', 'list'],
      args: [C, query],
      write: false,
    },
    {
      name: 'create',
      call: (c: EvaluationController, r) => c.create(r, C, dto as never),
      target: ['service', 'create'],
      args: [C, dto],
      write: true,
    },
    {
      name: 'results',
      call: (c: EvaluationController, r) => c.results(r, C, ID, query as never),
      target: ['service', 'results'],
      args: [C, ID, query],
      write: false,
    },
    {
      name: 'start',
      call: (c: EvaluationController, r) => c.start(r, C, ID),
      target: ['service', 'start'],
      args: [C, ID],
      write: true,
    },
    {
      name: 'submit',
      call: (c: EvaluationController, r) => c.submit(r, C, ID, S, dto as never),
      target: ['service', 'submit'],
      args: [C, ID, S, dto],
      write: true,
    },
  ] as Case[],
  (m, d) =>
    new EvaluationController(
      m.service as unknown as EvaluationService,
      d.identity as unknown as IdentityService,
      d.security as unknown as IdentitySecurityService,
      d.limiter as unknown as AcademicWriteLimiter,
    ) as never,
  { limited: true },
);

describe('EnrollmentController sin identificador de visitante', () => {
  it('no inventa un digest cuando la cabecera falta o no es válida', async () => {
    const deps = harness();
    const enrollment = { request: jest.fn().mockResolvedValue({}) };
    const controller = new EnrollmentController(
      enrollment as unknown as EnrollmentService,
      {} as ClassroomService,
      deps.identity as unknown as IdentityService,
      deps.security as unknown as IdentitySecurityService,
    );
    for (const header of [undefined, 'no-hex', 'A'.repeat(64)])
      await controller.request(
        { headers: { 'x-esapiens-visitor': header } } as unknown as Request,
        { courseId: C } as never,
      );
    expect(enrollment.request.mock.calls.map((call) => call[2])).toEqual([
      null,
      null,
      null,
    ]);
  });
});
