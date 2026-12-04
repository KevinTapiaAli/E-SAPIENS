import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import type { Request } from 'express';
import type { SessionUser } from '@esapiens/contracts';
import { AttendanceController } from './attendance.controller';
import { SaveAttendanceDto } from './attendance.dto';
import {
  AttendanceService,
  summarizeSession,
  summarizeStudent,
} from './attendance.service';
import type { AcademicWriteLimiter } from './academic-write-limiter';
import type { IdentityService } from '../identity/identity.service';
import type { IdentitySecurityService } from '../identity/identity-security.service';

const student = '11111111-1111-4111-8111-111111111111';
const errors = async (body: unknown) =>
  (
    await validate(plainToInstance(SaveAttendanceDto, body), {
      whitelist: true,
      forbidNonWhitelisted: true,
    })
  ).flatMap((e) => [
    ...Object.values(e.constraints ?? {}),
    ...e.children!.flatMap((c) =>
      c.children!.flatMap((g) => Object.values(g.constraints ?? {})),
    ),
  ]);

describe('DTO de registro de asistencia', () => {
  it('acepta los cuatro estados y recorta la justificación', async () => {
    const dto = plainToInstance(SaveAttendanceDto, {
      records: [
        {
          studentId: student,
          state: 'justificado',
          justification: '  Certificado médico ',
        },
      ],
    });
    expect(await validate(dto)).toEqual([]);
    expect(dto.records[0].justification).toBe('Certificado médico');
  });

  it.each([
    [{ records: [{ studentId: student, state: 'otro' }] }],
    [{ records: [{ studentId: student, state: 'justificado' }] }],
    [
      {
        records: [
          { studentId: student, state: 'justificado', justification: '   ' },
        ],
      },
    ],
    [
      {
        records: [
          {
            studentId: student,
            state: 'justificado',
            justification: 'x'.repeat(301),
          },
        ],
      },
    ],
    [
      {
        records: [
          {
            studentId: student,
            state: 'presente',
            justification: 'No corresponde',
          },
        ],
      },
    ],
    [{ records: [{ studentId: 'no-uuid', state: 'presente' }] }],
    [{ records: [] }],
    [
      {
        records: [
          { studentId: student, state: 'presente' },
          { studentId: student, state: 'tarde' },
        ],
      },
    ],
  ])('rechaza un registro inválido %#', async (body) => {
    expect((await errors(body)).length).toBeGreaterThan(0);
  });

  it('explica cuándo corresponde la justificación', async () => {
    expect(
      await errors({ records: [{ studentId: student, state: 'justificado' }] }),
    ).toContain(
      'La falta justificada requiere un motivo de 1 a 300 caracteres.',
    );
    expect(
      await errors({
        records: [{ studentId: student, state: 'ausente', justification: 'x' }],
      }),
    ).toContain('Solo una falta justificada lleva justificación.');
  });
});

describe('resúmenes de asistencia', () => {
  const base = {
    id: 's',
    title: 'Clase',
    platform: 'meet' as const,
    startsAt: '2026-11-20T14:45:00.000Z',
    endsAt: '2026-11-20T16:15:00.000Z',
    editable: true,
  };

  it('cuenta los estudiantes sin registro como ausentes', () => {
    expect(
      summarizeSession({
        ...base,
        status: 'finalizada',
        enrolled: 5,
        recorded: 4,
        present: 2,
        late: 1,
        justified: 1,
      }),
    ).toMatchObject({ absent: 1, percent: 75, pendingRegistration: false });
  });

  it('una clase finalizada sin registros queda pendiente y sin porcentaje', () => {
    expect(
      summarizeSession({
        ...base,
        status: 'finalizada',
        enrolled: 5,
        recorded: 0,
        present: 0,
        late: 0,
        justified: 0,
      }),
    ).toMatchObject({ absent: 5, percent: null, pendingRegistration: true });
  });

  it('suma todas las materias con la misma regla', () => {
    const course = (present: number, justified: number, finished: number) => ({
      courseId: `${present}`,
      course: 'Materia',
      finished,
      present,
      late: 0,
      absent: finished - present - justified,
      justified,
      sessions: [],
    });
    const result = summarizeStudent([course(3, 1, 4), course(0, 0, 0)]);
    expect(result.courses.map((c) => c.percent)).toEqual([100, null]);
    expect(result.overall).toMatchObject({
      finished: 4,
      justified: 1,
      percent: 100,
    });
    expect(summarizeStudent([]).overall.percent).toBeNull();
  });
});

describe('AttendanceController', () => {
  const user = { id: 'u' } as SessionUser;
  const req = {} as Request;
  const make = () => {
    const service = {
      sessions: jest.fn().mockResolvedValue([]),
      session: jest.fn().mockResolvedValue({}),
      save: jest.fn().mockResolvedValue({}),
      mine: jest.fn().mockResolvedValue({}),
    };
    const security = { checkOrigin: jest.fn(), token: jest.fn(() => 't') };
    const limiter = { check: jest.fn() };
    const controller = new AttendanceController(
      service as unknown as AttendanceService,
      {
        authenticate: jest.fn().mockResolvedValue(user),
      } as unknown as IdentityService,
      security as unknown as IdentitySecurityService,
      limiter as unknown as AcademicWriteLimiter,
    );
    return { controller, service, security, limiter };
  };

  it('las lecturas no comprueban origen ni consumen el límite', async () => {
    const { controller, service, security, limiter } = make();
    await controller.sessions(req, 'c', { role: 'docente' });
    await controller.session(req, 'c', 's', { role: 'administrador' });
    await controller.mine(req);
    expect(service.sessions).toHaveBeenCalledWith(user, 'c', 'docente');
    expect(service.session).toHaveBeenCalledWith(
      user,
      'c',
      's',
      'administrador',
    );
    expect(service.mine).toHaveBeenCalledWith(user);
    expect(security.checkOrigin).not.toHaveBeenCalled();
    expect(limiter.check).not.toHaveBeenCalled();
  });

  it('la escritura comprueba origen y límite antes de guardar', async () => {
    const { controller, service, security, limiter } = make();
    const body = { records: [] } as unknown as SaveAttendanceDto;
    await controller.save(req, 'c', 's', { role: 'docente' }, body);
    expect(security.checkOrigin).toHaveBeenCalledWith(req);
    expect(limiter.check).toHaveBeenCalledWith('u');
    expect(service.save).toHaveBeenCalledWith(user, 'c', 's', 'docente', body);
  });
});
