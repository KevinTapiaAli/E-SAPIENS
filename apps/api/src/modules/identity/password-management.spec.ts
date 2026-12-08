import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import type { Request } from 'express';
import type { SessionUser } from '@esapiens/contracts';
import type { DatabaseService } from '../../infrastructure/database/database.service';
import type { ServiceClient } from '../../infrastructure/services/service-client';
import { RemoteIdentityService } from '../../infrastructure/services/remote-identity';
import { ChangePasswordDto } from './identity.dto';
import { IdentityController } from './identity.controller';
import type { IdentitySecurityService } from './identity-security.service';
import { IdentityService, requirePasswordCurrent } from './identity.service';
import {
  generateTemporaryPassword,
  hashPassword,
  TEMPORARY_PASSWORD_ALPHABET,
  verifyPassword,
} from './password';
import type { SessionJwtService } from './session-jwt.service';
import { PasswordResetDto } from './user-management.dto';
import { UserManagementService } from './user-management.service';

const USER = '11111111-1111-4111-8111-111111111111';
const SESSION = '22222222-2222-4222-8222-222222222222';
const TARGET = '33333333-3333-4333-8333-333333333333';
// Valores de prueba generados aquí; no corresponden a ninguna cuenta real.
const CURRENT = 'frase-actual-de-prueba-001';
const NEXT = 'frase-nueva-de-prueba-002';

const person = (values: Partial<SessionUser> = {}): SessionUser => ({
  id: USER,
  email: 'persona@example.test',
  firstName: 'Ana',
  lastName: 'Prueba',
  timeZone: 'America/La_Paz',
  roles: ['estudiante'],
  permissions: ['dashboard.student'],
  mustChangePassword: false,
  ...values,
});
const director = person({
  id: 'director-1',
  roles: ['administrador'],
  permissions: ['dashboard.admin', 'identity.manage', 'identity.review'],
});
const general = person({
  ...director,
  id: 'general-1',
  roles: ['administrador_general'],
});

/** Base de datos simulada: respuestas en orden y registro de SQL y parámetros. */
function database(...responses: { rows?: unknown[]; rowCount?: number }[]) {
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
  const calls = () =>
    query.mock.calls.map(([text, params]) => ({
      sql: String(text),
      params: (params ?? []) as unknown[],
    }));
  return {
    db: { query, transaction } as unknown as DatabaseService,
    query,
    transaction,
    calls,
  };
}

const jwt = {
  verify: jest.fn().mockResolvedValue({ sessionId: SESSION, userId: USER }),
} as unknown as SessionJwtService;

describe('Gestión de contraseñas', () => {
  describe('validación de DTO', () => {
    const errors = async (dto: object) =>
      (await validate(plainToInstance(ChangePasswordDto, dto))).map(
        (e) => e.property,
      );

    it('rechaza 14 y 129 caracteres y acepta los límites 15 y 128', async () => {
      expect(
        await errors({ currentPassword: 'a'.repeat(14), newPassword: NEXT }),
      ).toEqual(['currentPassword']);
      expect(
        await errors({
          currentPassword: CURRENT,
          newPassword: 'a'.repeat(129),
        }),
      ).toEqual(['newPassword']);
      expect(
        await errors({
          currentPassword: 'a'.repeat(15),
          newPassword: 'b'.repeat(128),
        }),
      ).toEqual([]);
      expect(await errors({ currentPassword: 1, newPassword: null })).toEqual([
        'currentPassword',
        'newPassword',
      ]);
    });

    it('exige un motivo de 3 a 300 caracteres sin espacios sobrantes', async () => {
      const dto = plainToInstance(PasswordResetDto, {
        reason: '   Olvidó   su contraseña  ',
      });
      expect(dto.reason).toBe('Olvidó su contraseña');
      expect(await validate(dto)).toEqual([]);
      for (const reason of ['  ab  ', 'x'.repeat(301), 7])
        expect(
          await validate(plainToInstance(PasswordResetDto, { reason })),
        ).toHaveLength(1);
    });
  });

  describe('contraseña temporal', () => {
    it('tiene entre 16 y 20 caracteres de un alfabeto sin ambigüedades', () => {
      expect(TEMPORARY_PASSWORD_ALPHABET).not.toMatch(/[0O1lIo]/);
      const seen = new Set<string>();
      const samples = Array.from({ length: 500 }, generateTemporaryPassword);
      for (const value of samples) {
        expect(value.length).toBeGreaterThanOrEqual(16);
        expect(value.length).toBeLessThanOrEqual(20);
        expect(value).toMatch(/^[A-HJ-NP-Za-km-np-z2-9]+$/);
        for (const char of value) seen.add(char);
      }
      expect(new Set(samples).size).toBe(samples.length);
      expect(seen.size).toBe(TEMPORARY_PASSWORD_ALPHABET.length);
    });
  });

  describe('cambio obligatorio', () => {
    it('bloquea con PASSWORD_CHANGE_REQUIRED salvo las rutas permitidas', () => {
      const pending = person({ mustChangePassword: true });
      try {
        requirePasswordCurrent(pending);
        throw new Error('debía bloquear');
      } catch (error) {
        expect(error).toBeInstanceOf(ForbiddenException);
        expect((error as ForbiddenException).getResponse()).toMatchObject({
          code: 'PASSWORD_CHANGE_REQUIRED',
        });
      }
      expect(
        requirePasswordCurrent(pending, { allowPasswordChange: true }),
      ).toBe(pending);
      expect(requirePasswordCurrent(person())).toEqual(person());
    });

    it('aplica el bloqueo en authenticate, el punto central de la sesión', async () => {
      const { db } = database(
        { rows: [person({ mustChangePassword: true })] },
        { rows: [person({ mustChangePassword: true })] },
      );
      const identity = new IdentityService(db, jwt);
      await expect(identity.authenticate('token')).rejects.toMatchObject({
        status: 403,
        response: { code: 'PASSWORD_CHANGE_REQUIRED' },
      });
      await expect(
        identity.authenticate('token', { allowPasswordChange: true }),
      ).resolves.toMatchObject({ mustChangePassword: true });
    });

    it('el gateway aplica la misma regla a la respuesta de identity/me', async () => {
      const client = {
        request: jest
          .fn()
          .mockResolvedValue(person({ mustChangePassword: true })),
      } as unknown as ServiceClient;
      const remote = new RemoteIdentityService(client, {
        cookieName: 'esapiens_session',
      } as IdentitySecurityService);
      await expect(remote.authenticate('a.b.c')).rejects.toMatchObject({
        status: 403,
        response: { code: 'PASSWORD_CHANGE_REQUIRED' },
      });
      await expect(
        remote.authenticate('a.b.c', { allowPasswordChange: true }),
      ).resolves.toMatchObject({ mustChangePassword: true });
    });

    describe('rutas del servicio de identidad', () => {
      const pending = person({
        ...director,
        mustChangePassword: true,
      });
      const setup = () => {
        const { db } = database();
        (db.query as jest.Mock).mockResolvedValue({
          rows: [pending],
          rowCount: 1,
        });
        const identity = new IdentityService(db, jwt);
        jest.spyOn(identity, 'changePassword').mockResolvedValue();
        jest.spyOn(identity, 'logout').mockResolvedValue();
        const security = {
          checkOrigin: jest.fn(),
          token: () => 'token',
          limit: jest.fn().mockResolvedValue(undefined),
          clearCookie: jest.fn(),
        } as unknown as IdentitySecurityService;
        const resetPassword = jest.fn();
        const people = { resetPassword } as unknown as UserManagementService;
        return {
          controller: new IdentityController(identity, security, people),
          resetPassword,
        };
      };
      const request = {} as Request;

      it('permite GET me, POST password y POST logout', async () => {
        const { controller } = setup();
        await expect(controller.me(request)).resolves.toMatchObject({
          mustChangePassword: true,
        });
        await expect(
          controller.changePassword(
            { currentPassword: CURRENT, newPassword: NEXT },
            request,
          ),
        ).resolves.toBeUndefined();
        await expect(
          controller.logout(request, {} as never),
        ).resolves.toMatchObject({ message: 'Sesión cerrada.' });
      });

      it('bloquea el resto de rutas protegidas antes de ejecutarlas', async () => {
        const { controller, resetPassword } = setup();
        for (const call of [
          () => controller.dashboard('administrador' as never, request),
          () => controller.pending({}, request),
          () =>
            controller.review(
              TARGET,
              { decision: 'aprobar', reason: 'Revisado' },
              request,
            ),
          () => controller.resetPassword(TARGET, { reason: 'Olvido' }, request),
        ])
          await expect(call()).rejects.toMatchObject({
            status: 403,
            response: { code: 'PASSWORD_CHANGE_REQUIRED' },
          });
        expect(resetPassword).not.toHaveBeenCalled();
      });
    });
  });

  describe('cambio de la contraseña propia', () => {
    let currentHash: string;
    beforeAll(async () => {
      currentHash = await hashPassword(CURRENT);
    });

    it('verifica la actual, guarda Argon2id y conserva solo la sesión actual', async () => {
      const { db, calls, transaction } = database(
        { rows: [{ password_hash: currentHash }] },
        { rows: [{ estado: 'aprobado', password_hash: currentHash }] },
        { rows: [{}], rowCount: 1 },
      );
      await new IdentityService(db, jwt).changePassword(person(), 'token', {
        currentPassword: CURRENT,
        newPassword: NEXT,
      });
      expect(transaction).toHaveBeenCalledTimes(1);
      const sql = calls();
      expect(sql[1].sql).toMatch(/FOR UPDATE/);
      expect(sql[3]).toEqual({
        sql: "SELECT set_config('app.actor_id',$1,true)",
        params: [USER],
      });
      const update = sql[4];
      expect(update.sql).toMatch(
        /SET password_hash=\$2,contrasena_actualizada_en=now\(\),debe_cambiar_contrasena=false WHERE id=\$1/,
      );
      const stored = String(update.params[1]);
      expect(stored.startsWith('$argon2id$')).toBe(true);
      await expect(verifyPassword(stored, NEXT)).resolves.toBe(true);
      expect(sql[5]).toEqual({
        sql: 'UPDATE lms.sesiones SET revocada_en=now() WHERE usuario_id=$1 AND id<>$2 AND revocada_en IS NULL',
        params: [USER, SESSION],
      });
      // Ni la contraseña actual ni la nueva viajan en texto plano a la base.
      expect(JSON.stringify(sql)).not.toContain(CURRENT);
      expect(JSON.stringify(sql)).not.toContain(NEXT);
    });

    it('responde 400 CURRENT_PASSWORD_INVALID (no 401) si la actual es incorrecta', async () => {
      const { db, transaction } = database({
        rows: [{ password_hash: currentHash }],
      });
      const error = await new IdentityService(db, jwt)
        .changePassword(person(), 'token', {
          currentPassword: 'otra-frase-incorrecta-003',
          newPassword: NEXT,
        })
        .catch((e: unknown) => e);
      expect(error).toBeInstanceOf(BadRequestException);
      expect(error).toMatchObject({
        status: 400,
        response: { code: 'CURRENT_PASSWORD_INVALID' },
      });
      expect(transaction).not.toHaveBeenCalled();
    });

    it('rechaza que la nueva sea igual a la actual sin consultar la base', async () => {
      const { db, query } = database();
      await expect(
        new IdentityService(db, jwt).changePassword(person(), 'token', {
          currentPassword: CURRENT,
          newPassword: CURRENT,
        }),
      ).rejects.toMatchObject({
        status: 400,
        response: { code: 'PASSWORD_UNCHANGED' },
      });
      expect(query).not.toHaveBeenCalled();
    });

    it('no cambia nada si la contraseña cambió en paralelo o la sesión ya no es válida', async () => {
      const concurrent = database(
        { rows: [{ password_hash: currentHash }] },
        { rows: [{ estado: 'aprobado', password_hash: 'otro-hash' }] },
        { rows: [{}], rowCount: 1 },
      );
      await expect(
        new IdentityService(concurrent.db, jwt).changePassword(
          person(),
          'token',
          { currentPassword: CURRENT, newPassword: NEXT },
        ),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(concurrent.calls()).toHaveLength(3);

      const revoked = database(
        { rows: [{ password_hash: currentHash }] },
        { rows: [{ estado: 'aprobado', password_hash: currentHash }] },
        { rows: [], rowCount: 0 },
      );
      await expect(
        new IdentityService(revoked.db, jwt).changePassword(person(), 'token', {
          currentPassword: CURRENT,
          newPassword: NEXT,
        }),
      ).rejects.toBeInstanceOf(UnauthorizedException);
      expect(revoked.calls()).toHaveLength(3);

      const gone = database({ rows: [] });
      await expect(
        new IdentityService(gone.db, jwt).changePassword(person(), 'token', {
          currentPassword: CURRENT,
          newPassword: NEXT,
        }),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it('aplica el límite por usuario antes de verificar la contraseña', async () => {
      const authenticate = jest.fn().mockResolvedValue(person());
      const changePassword = jest.fn();
      const identity = {
        authenticate,
        changePassword,
      } as unknown as IdentityService;
      const limited = Object.assign(new Error('429'), { status: 429 });
      const checkOrigin = jest.fn();
      const limit = jest.fn().mockRejectedValue(limited);
      const security = {
        checkOrigin,
        token: () => 'token',
        limit,
      } as unknown as IdentitySecurityService;
      const controller = new IdentityController(
        identity,
        security,
        {} as UserManagementService,
      );
      const request = {} as Request;
      await expect(
        controller.changePassword(
          { currentPassword: CURRENT, newPassword: NEXT },
          request,
        ),
      ).rejects.toBe(limited);
      expect(checkOrigin).toHaveBeenCalledWith(request);
      expect(authenticate).toHaveBeenCalledWith('token', {
        allowPasswordChange: true,
      });
      expect(limit).toHaveBeenCalledWith(request, 'password', USER);
      expect(changePassword).not.toHaveBeenCalled();
    });
  });

  describe('restablecimiento por administración', () => {
    const setup = (...responses: { rows?: unknown[]; rowCount?: number }[]) => {
      const mock = database(...responses);
      const service = new UserManagementService(mock.db, {
        authorize: IdentityService.prototype.authorize,
      } as IdentityService);
      return { ...mock, service };
    };
    const target = (estado: string, ...roles: string[]) => [
      { rows: [{ estado }] },
      { rows: roles.map((codigo) => ({ codigo })) },
    ];
    const dto = { reason: 'Olvidó su contraseña' };

    it('genera la temporal, obliga a cambiarla, revoca sesiones y audita sin la contraseña', async () => {
      const logs = (['log', 'error', 'warn', 'debug', 'verbose'] as const).map(
        (level) => jest.spyOn(Logger.prototype, level).mockImplementation(),
      );
      const consoles = (['log', 'error', 'warn', 'info', 'debug'] as const).map(
        (level) => jest.spyOn(console, level).mockImplementation(),
      );
      try {
        const { service, calls } = setup(...target('aprobado', 'docente'));
        const { temporaryPassword } = await service.resetPassword(
          director,
          TARGET,
          dto,
        );
        expect(temporaryPassword).toMatch(/^[A-HJ-NP-Za-km-np-z2-9]{16,20}$/);
        const sql = calls();
        expect(sql[0].sql).toMatch(/FOR UPDATE/);
        expect(sql[2].params).toEqual([director.id]);
        expect(sql[3].sql).toMatch(
          /SET password_hash=\$2,debe_cambiar_contrasena=true,contrasena_actualizada_en=now\(\) WHERE id=\$1/,
        );
        await expect(
          verifyPassword(String(sql[3].params[1]), temporaryPassword),
        ).resolves.toBe(true);
        expect(sql[4]).toEqual({
          sql: 'UPDATE lms.sesiones SET revocada_en=now() WHERE usuario_id=$1 AND revocada_en IS NULL',
          params: [TARGET],
        });
        expect(sql[5]).toEqual({
          sql: 'INSERT INTO lms.restablecimientos_contrasena(usuario_id,responsable_id,motivo) VALUES($1,$2,$3)',
          params: [TARGET, director.id, dto.reason],
        });
        expect(JSON.stringify(sql)).not.toContain(temporaryPassword);
        for (const spy of [...logs, ...consoles])
          expect(JSON.stringify(spy.mock.calls)).not.toContain(
            temporaryPassword,
          );
      } finally {
        for (const spy of [...logs, ...consoles]) spy.mockRestore();
      }
    });

    it('aplica la jerarquía: un director no restablece al administrador general ni a otro director', async () => {
      for (const roles of [['administrador_general'], ['administrador'], []]) {
        const { service, calls } = setup(...target('aprobado', ...roles));
        await expect(
          service.resetPassword(director, TARGET, dto),
        ).rejects.toMatchObject({
          status: 403,
          response: { code: 'ACCOUNT_PROTECTED' },
        });
        expect(calls().some(({ sql }) => /^(UPDATE|INSERT)/.test(sql))).toBe(
          false,
        );
      }
      const allowed = setup(...target('aprobado', 'administrador'));
      await expect(
        allowed.service.resetPassword(general, TARGET, dto),
      ).resolves.toHaveProperty('temporaryPassword');
      const protectedGeneral = setup(
        ...target('aprobado', 'administrador_general'),
      );
      await expect(
        protectedGeneral.service.resetPassword(general, TARGET, dto),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('prohíbe el auto-restablecimiento y exige identity.manage antes de abrir la transacción', async () => {
      const own = setup();
      await expect(
        own.service.resetPassword(director, director.id, dto),
      ).rejects.toMatchObject({
        status: 403,
        response: { code: 'OWN_PASSWORD_RESET_FORBIDDEN' },
      });
      expect(own.transaction).not.toHaveBeenCalled();
      const teacher = setup();
      await expect(
        teacher.service.resetPassword(
          person({ roles: ['docente'], permissions: ['dashboard.teacher'] }),
          TARGET,
          dto,
        ),
      ).rejects.toMatchObject({
        status: 403,
        response: { code: 'INSUFFICIENT_PERMISSION' },
      });
      expect(teacher.transaction).not.toHaveBeenCalled();
    });

    it('responde 409 si la cuenta no está aprobada y 404 si no existe', async () => {
      for (const estado of ['pendiente', 'suspendido', 'rechazado']) {
        const { service, calls } = setup(...target(estado, 'estudiante'));
        await expect(
          service.resetPassword(director, TARGET, dto),
        ).rejects.toMatchObject({
          status: 409,
          response: { code: 'ACCOUNT_NOT_APPROVED' },
        });
        expect(calls()).toHaveLength(2);
      }
      const missing = setup({ rows: [] });
      await expect(
        missing.service.resetPassword(director, TARGET, dto),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });
});
