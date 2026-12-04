import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import type { SessionUser } from '@esapiens/contracts';
import type { Request, Response } from 'express';
import type { DatabaseService } from '../../infrastructure/database/database.service';
import { IdentityService } from '../identity/identity.service';
import type { IdentitySecurityService } from '../identity/identity-security.service';
import { spreadsheetType } from './excel';
import { ExportQuery, ExportsController } from './exports.controller';
import type { EnrollmentReportQuery } from './enrollment-report';

const COURSE = '44444444-4444-4444-8444-444444444444';
const admin = {
  id: 'admin-1',
  roles: ['administrador'],
  permissions: ['academic.read'],
} as SessionUser;
const teacher = {
  id: 'teacher-1',
  roles: ['docente'],
  permissions: ['teaching.manage'],
} as SessionUser;

function setup(user: SessionUser, rows: unknown[] = [], rowCount = 1) {
  const db = {
    query: jest.fn().mockResolvedValue({ rows, rowCount: rows.length }),
  };
  const identity = {
    authenticate: jest.fn().mockResolvedValue(user),
    // Lógica real de rol y permiso, sin acceso a base de datos.
    authorize: jest.fn(IdentityService.prototype.authorize),
  };
  const security = { token: jest.fn().mockReturnValue('cookie') };
  const controller = new ExportsController(
    db as unknown as DatabaseService,
    identity as unknown as IdentityService,
    security as unknown as IdentitySecurityService,
  );
  const headers = new Map<string, string>();
  const res = {
    setHeader: (name: string, value: string) => headers.set(name, value),
    send: jest.fn(),
  } as unknown as Response & { send: jest.Mock };
  const allowCourse = () =>
    db.query.mockResolvedValueOnce({ rows: [{}], rowCount });
  return { db, identity, controller, headers, res, allowCourse };
}

const exportQuery = (values: Partial<ExportQuery>) =>
  Object.assign(new ExportQuery(), values);
const req = {} as Request;

describe('ExportsController', () => {
  describe('matrículas', () => {
    it('exige lectura académica de administración antes de consultar', async () => {
      const { controller, db, res } = setup(teacher);
      await expect(
        controller.enrollments({} as EnrollmentReportQuery, req, res),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(db.query).not.toHaveBeenCalled();
    });

    it('exporta las matrículas con fecha UTC y el número de filas', async () => {
      const { controller, res, headers } = setup(admin, [
        {
          student: 'Ana Pérez',
          course: 'Contabilidad I',
          status: 'activa',
          enrolledAt: '2026-11-02T13:00:00-04:00',
          reason: 'Pago confirmado',
        },
      ]);
      await controller.enrollments({} as EnrollmentReportQuery, req, res);
      expect(headers.get('Content-Type')).toBe(spreadsheetType);
      expect(headers.get('X-Export-Rows')).toBe('1');
      expect(headers.get('Content-Disposition')).toMatch(
        /^attachment; filename="esapiens-matriculas-\d{4}-\d{2}-\d{2}\.xlsx"$/,
      );
      expect(res.send).toHaveBeenCalledWith(expect.any(Buffer));
    });

    it('rechaza descargas incompletas de más de 10.000 filas', async () => {
      const { controller, res } = setup(
        admin,
        Array.from({ length: 10001 }, () => ({})),
      );
      await expect(
        controller.enrollments({} as EnrollmentReportQuery, req, res),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(res.send).not.toHaveBeenCalled();
    });
  });

  describe('docentes y estudiantes', () => {
    it('responde 404 para un tipo de archivo desconocido tras autorizar', async () => {
      const { controller, db, identity, res } = setup(admin);
      await expect(
        controller.export('pagos.xlsx', exportQuery({}), req, res),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(identity.authorize).toHaveBeenCalledWith(
        admin,
        'administrador',
        'academic.read',
      );
      expect(db.query).not.toHaveBeenCalled();
    });

    it('un docente no puede descargar el listado de docentes', async () => {
      const { controller, db, res } = setup(teacher);
      await expect(
        controller.export(
          'docentes.xlsx',
          exportQuery({ role: 'docente' }),
          req,
          res,
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(db.query).not.toHaveBeenCalled();
    });

    it.each([
      ['un estado de matrícula para administración', { state: 'activa' }],
      ['un filtro de avance para administración', { stage: 'en_curso' }],
    ])('rechaza %s', async (_label, values) => {
      const { controller, db, res } = setup(admin);
      await expect(
        controller.export('estudiantes.xlsx', exportQuery(values), req, res),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(db.query).not.toHaveBeenCalled();
    });

    it('rechaza un estado de cuenta en la exportación docente', async () => {
      const { controller, res } = setup(teacher);
      await expect(
        controller.export(
          'estudiantes.xlsx',
          exportQuery({ role: 'docente', state: 'aprobado' }),
          req,
          res,
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('responde 404 si la materia no está asignada al docente de la sesión', async () => {
      const { controller, db, res, allowCourse } = setup(teacher, [], 0);
      allowCourse();
      await expect(
        controller.export(
          'estudiantes.xlsx',
          exportQuery({ role: 'docente', courseId: COURSE }),
          req,
          res,
        ),
      ).rejects.toThrow('Materia no disponible para este docente.');
      expect(db.query).toHaveBeenCalledTimes(1);
      expect(db.query.mock.calls[0][1]).toEqual([teacher.id, COURSE]);
      expect(res.send).not.toHaveBeenCalled();
    });

    it('exporta Mis estudiantes con el alcance del docente de la sesión', async () => {
      const { controller, db, res, headers, allowCourse } = setup(teacher);
      allowCourse();
      db.query.mockResolvedValueOnce({
        rows: [{ materia: 'Costos', estudiante: 'Ana', progreso: 50 }],
        rowCount: 1,
      });
      await controller.export(
        'estudiantes.xlsx',
        exportQuery({
          role: 'docente',
          courseId: COURSE,
          q: 'ana',
          state: 'activa',
          stage: 'en_curso',
        }),
        req,
        res,
      );
      expect(db.query.mock.calls[1][1]).toEqual([
        teacher.id,
        'docente',
        COURSE,
        'ana',
        'activa',
        null,
        'en_curso',
      ]);
      expect(headers.get('Content-Disposition')).toMatch(
        /filename="esapiens-mis-estudiantes-\d{4}-\d{2}-\d{2}\.xlsx"/,
      );
      expect(headers.get('X-Export-Rows')).toBe('1');
    });

    it.each([
      ['docentes.xlsx', 'docente', 'curso_docentes'],
      ['estudiantes.xlsx', 'estudiante', 'inscripciones'],
    ])(
      'administración exporta %s filtrando por el rol %s',
      async (kind, role, relation) => {
        const { controller, db, res, headers } = setup(admin, [
          { nombre: 'Ana Pérez', correo: 'ana@example.test' },
        ]);
        await controller.export(
          kind,
          exportQuery({ q: 'ana', state: 'aprobado', courseId: COURSE }),
          req,
          res,
        );
        const [sql, params] = db.query.mock.calls[0] as [string, unknown[]];
        expect(params).toEqual([role, 'ana', 'aprobado', COURSE]);
        expect(sql).toContain(`lms.${relation} rel`);
        expect(headers.get('Content-Disposition')).toContain(
          `esapiens-${kind.replace('.xlsx', '')}-`,
        );
      },
    );

    it('rechaza exportaciones administrativas de más de 10.000 filas', async () => {
      const { controller, res } = setup(
        admin,
        Array.from({ length: 10001 }, () => ({})),
      );
      await expect(
        controller.export('docentes.xlsx', exportQuery({}), req, res),
      ).rejects.toThrow('Hay más de 10.000 filas');
      expect(res.send).not.toHaveBeenCalled();
    });
  });
});
