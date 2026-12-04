import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import type { SessionUser } from '@esapiens/contracts';
import type { DatabaseService } from '../../infrastructure/database/database.service';
import { IdentityService } from './identity.service';
import { UserManagementService } from './user-management.service';
import type {
  CreateManagedUserDto,
  ManagedUserStateDto,
} from './user-management.dto';

const director: SessionUser = {
  id: 'director-1',
  email: 'director@example.test',
  firstName: 'Dirección',
  lastName: 'Académica',
  timeZone: 'America/La_Paz',
  roles: ['administrador'],
  permissions: ['dashboard.admin', 'identity.manage'],
};
const general: SessionUser = {
  ...director,
  id: 'general-1',
  roles: ['administrador_general'],
};
const TARGET = '55555555-5555-4555-8555-555555555555';

/** Cliente transaccional con respuestas en orden y registro de SQL. */
function setup(...responses: { rows?: unknown[]; rowCount?: number }[]) {
  const query = jest.fn();
  for (const response of responses)
    query.mockResolvedValueOnce({
      rows: response.rows ?? [],
      rowCount: response.rowCount ?? response.rows?.length ?? 0,
    });
  query.mockResolvedValue({ rows: [], rowCount: 1 });
  const transaction = jest.fn((work: (client: unknown) => Promise<unknown>) =>
    work({ query }),
  );
  const service = new UserManagementService(
    { transaction } as unknown as DatabaseService,
    { authorize: IdentityService.prototype.authorize } as IdentityService,
  );
  const sql = () => query.mock.calls.map(([text]) => String(text));
  return { service, query, transaction, sql };
}

const teacherDto = (values: Partial<CreateManagedUserDto> = {}) =>
  ({
    role: 'docente',
    email: 'docente@example.test',
    password: 'NotARealPassword123!',
    firstName: 'Diego',
    lastName: 'Rojas',
    reason: 'Alta para el semestre',
    specialty: '  Contabilidad de costos  ',
    qualificationReview: '  Título y experiencia verificados  ',
    curriculumUrl: 'https://example.test/cv.pdf',
    ...values,
  }) as CreateManagedUserDto;

const stateDto = (values: Partial<ManagedUserStateDto> = {}) =>
  ({
    status: 'suspendido',
    expectedStatus: 'aprobado',
    reason: 'Solicitud institucional',
    ...values,
  }) as ManagedUserStateDto;

describe('UserManagementService', () => {
  describe('revisión de formación docente', () => {
    const review = {
      specialty: 'Auditoría',
      qualificationReview: 'Revisé el título profesional',
      revision: 3,
    };

    it('exige identity.manage antes de abrir la transacción', async () => {
      const { service, transaction } = setup();
      await expect(
        service.reviewTeacher(
          { ...director, permissions: ['dashboard.admin'] },
          TARGET,
          review as never,
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(transaction).not.toHaveBeenCalled();
    });

    it.each([
      ['HTTP sin cifrar', 'http://example.test/cv.pdf'],
      ['credenciales en el enlace', 'https://user:pass@example.test/cv.pdf'],
      ['un texto que no es URL', 'no es un enlace'],
    ])('rechaza un currículum con %s sin tocar la base', async (_l, url) => {
      const { service, transaction } = setup();
      await expect(
        service.reviewTeacher(director, TARGET, {
          ...review,
          curriculumUrl: url,
        } as never),
      ).rejects.toMatchObject({
        status: 409,
        response: { code: 'INVALID_CURRICULUM_URL' },
      });
      expect(transaction).not.toHaveBeenCalled();
    });

    it('responde 409 si la revisión cambió mientras se editaba', async () => {
      const { service } = setup({}, { rowCount: 0 });
      await expect(
        service.reviewTeacher(director, TARGET, review as never),
      ).rejects.toMatchObject({
        response: { code: 'TEACHER_REVIEW_CONFLICT' },
      });
    });

    it('registra al revisor de la sesión y la revisión esperada', async () => {
      const { service, query } = setup({}, { rowCount: 1 });
      await service.reviewTeacher(director, TARGET, {
        ...review,
        curriculumUrl: 'https://example.test/cv',
      } as never);
      expect(query.mock.calls[0][1]).toEqual([director.id]);
      expect(query.mock.calls[1][1]).toEqual([
        TARGET,
        'Auditoría',
        'https://example.test/cv',
        'Revisé el título profesional',
        director.id,
        3,
      ]);
    });
  });

  describe('alta de cuentas', () => {
    it.each([
      ['sin especialidad', { specialty: ' ab ' }],
      ['con una revisión de formación breve', { qualificationReview: 'ok' }],
    ])(
      'rechaza un docente %s antes de abrir la transacción',
      async (_l, values) => {
        const { service, transaction } = setup();
        await expect(
          service.create(director, teacherDto(values)),
        ).rejects.toMatchObject({ response: { code: 'SPECIALTY_REQUIRED' } });
        expect(transaction).not.toHaveBeenCalled();
      },
    );

    it('responde 409 si el perfil no está configurado', async () => {
      const { service, sql } = setup({ rows: [] });
      await expect(
        service.create(director, teacherDto()),
      ).rejects.toMatchObject({ response: { code: 'ROLE_UNAVAILABLE' } });
      expect(sql()).toHaveLength(1);
    });

    it('no modifica una cuenta existente con el mismo correo', async () => {
      const { service, sql } = setup(
        { rows: [{ id: 'role-docente' }] },
        {},
        { rowCount: 0 },
      );
      await expect(
        service.create(director, teacherDto()),
      ).rejects.toMatchObject({ response: { code: 'EMAIL_EXISTS' } });
      expect(sql().some((text) => text.includes('usuario_roles'))).toBe(false);
    });

    it('crea un docente aprobado con perfil revisado, rol e historial', async () => {
      const { service, query, sql } = setup(
        { rows: [{ id: 'role-docente' }] },
        {},
        { rowCount: 1 },
      );
      await expect(service.create(director, teacherDto())).resolves.toEqual({
        message: expect.stringContaining('Cuenta creada y aprobada'),
      });
      const insert = query.mock.calls[2][1] as unknown[];
      expect(insert[5]).toMatch(/^\$argon2id\$/);
      expect(insert).not.toContain('NotARealPassword123!');
      expect(insert[6]).toBe(director.id);
      const profile = query.mock.calls.find(([text]) =>
        String(text).includes('perfiles_docentes'),
      )!;
      expect(profile[1]).toEqual([
        insert[0],
        'Contabilidad de costos',
        'https://example.test/cv.pdf',
        'Título y experiencia verificados',
        director.id,
      ]);
      expect(sql().at(-1)).toContain('historial_estado_usuario');
    });

    it('crea un estudiante sin perfil docente', async () => {
      const { service, sql } = setup(
        { rows: [{ id: 'role-estudiante' }] },
        {},
        { rowCount: 1 },
      );
      await service.create(
        director,
        teacherDto({
          role: 'estudiante',
          specialty: undefined,
          qualificationReview: undefined,
          curriculumUrl: undefined,
        }),
      );
      expect(sql().some((text) => text.includes('perfiles_docentes'))).toBe(
        false,
      );
    });
  });

  describe('estado de cuentas', () => {
    it('no permite cambiar el estado de la propia cuenta', async () => {
      const { service, transaction } = setup();
      await expect(
        service.state(director, director.id, stateDto()),
      ).rejects.toMatchObject({ response: { code: 'OWN_ACCOUNT_PROTECTED' } });
      expect(transaction).not.toHaveBeenCalled();
    });

    it('responde 404 para una cuenta inexistente', async () => {
      const { service } = setup({ rows: [] });
      await expect(
        service.state(director, TARGET, stateDto()),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it.each([
      ['sin roles', []],
      ['de dirección académica', [{ codigo: 'administrador' }]],
    ])(
      'un director no gestiona una cuenta %s',
      async (_l, roles: { codigo: string }[]) => {
        const { service } = setup(
          { rows: [{ estado: 'aprobado' }] },
          { rows: roles },
        );
        await expect(
          service.state(director, TARGET, stateDto()),
        ).rejects.toMatchObject({ response: { code: 'ACCOUNT_PROTECTED' } });
      },
    );

    it('el administrador general sí gestiona a dirección académica', async () => {
      const { service } = setup(
        { rows: [{ estado: 'aprobado' }] },
        { rows: [{ codigo: 'administrador' }] },
      );
      await expect(service.state(general, TARGET, stateDto())).resolves.toEqual(
        { message: 'Cuenta suspendida y sesiones cerradas.' },
      );
    });

    it('responde 409 si el estado cambió desde que se cargó', async () => {
      const { service } = setup(
        { rows: [{ estado: 'pendiente' }] },
        { rows: [{ codigo: 'docente' }] },
      );
      await expect(
        service.state(director, TARGET, stateDto()),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('no escribe si la cuenta ya tiene el estado pedido', async () => {
      const { service, sql } = setup(
        { rows: [{ estado: 'suspendido' }] },
        { rows: [{ codigo: 'estudiante' }] },
      );
      await expect(
        service.state(
          director,
          TARGET,
          stateDto({ expectedStatus: 'suspendido' }),
        ),
      ).resolves.toEqual({ message: 'La cuenta ya tiene ese estado.' });
      expect(sql()).toHaveLength(2);
    });

    it('al suspender registra historial y revoca las sesiones abiertas', async () => {
      const { service, query, sql } = setup(
        { rows: [{ estado: 'aprobado' }] },
        { rows: [{ codigo: 'estudiante' }] },
      );
      await service.state(director, TARGET, stateDto());
      const history = query.mock.calls.find(([text]) =>
        String(text).includes('historial_estado_usuario'),
      )!;
      expect(history[1]).toEqual([
        TARGET,
        'aprobado',
        'suspendido',
        director.id,
        'Solicitud institucional',
      ]);
      expect(sql().at(-1)).toContain('UPDATE lms.sesiones SET revocada_en');
    });

    it('al aprobar no revoca sesiones y pide un nuevo inicio de sesión', async () => {
      const { service, sql } = setup(
        { rows: [{ estado: 'suspendido' }] },
        { rows: [{ codigo: 'docente' }] },
      );
      await expect(
        service.state(
          director,
          TARGET,
          stateDto({ status: 'aprobado', expectedStatus: 'suspendido' }),
        ),
      ).resolves.toEqual({
        message: 'Cuenta aprobada. Debe iniciar sesión nuevamente.',
      });
      expect(sql().some((text) => text.includes('lms.sesiones'))).toBe(false);
    });
  });
});
