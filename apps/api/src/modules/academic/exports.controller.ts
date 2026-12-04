import {
  BadRequestException,
  Controller,
  Get,
  Header,
  NotFoundException,
  Param,
  Query,
  Req,
  Res,
} from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiOperation,
  ApiPropertyOptional,
  ApiProduces,
  ApiTags,
} from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { Transform } from 'class-transformer';
import type { Request, Response } from 'express';
import { DatabaseService } from '../../infrastructure/database/database.service';
import { IdentityService } from '../identity/identity.service';
import { IdentitySecurityService } from '../identity/identity-security.service';
import { type ExcelCell, sendWorkbook, spreadsheetType } from './excel';
import { progressStages } from './progress.dto';
import { progressCte, progressStageCondition } from './progress.queries';
import type { AcademicEnrollment } from '@esapiens/contracts';
import {
  EnrollmentReportQuery,
  enrollmentOrder,
  enrollmentParams,
  enrollmentRows,
} from './enrollment-report';

export class ExportQuery {
  @IsIn(['administrador', 'docente'])
  role: 'administrador' | 'docente' = 'administrador';
  @IsString()
  @MaxLength(100)
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  q = '';
  @IsIn([
    'todos',
    'aprobado',
    'pendiente',
    'rechazado',
    'suspendido',
    'activa',
    'suspendida',
    'abandonada',
    'cancelada',
  ])
  state = 'todos';
  @IsOptional()
  @IsUUID()
  courseId?: string;
  @ApiPropertyOptional({
    enum: progressStages,
    description: 'Filtro de avance de Mis estudiantes.',
  })
  @IsIn(progressStages)
  stage = 'todos';
}

@ApiTags('Exportaciones Excel')
@ApiCookieAuth()
@Controller('academic/exports')
export class ExportsController {
  constructor(
    private readonly db: DatabaseService,
    private readonly identity: IdentityService,
    private readonly security: IdentitySecurityService,
  ) {}

  @Get('matriculas.xlsx')
  @Header('Cache-Control', 'private, no-store')
  @Header('X-Content-Type-Options', 'nosniff')
  @ApiProduces(spreadsheetType)
  @ApiOperation({
    summary:
      'Matrículas completas con los filtros y el orden del registro administrativo',
  })
  async enrollments(
    @Query() query: EnrollmentReportQuery,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    const user = await this.identity.authenticate(this.security.token(req));
    this.identity.authorize(user, 'administrador', 'academic.read');
    const { order } = enrollmentOrder(query);
    const result = await this.db.query<AcademicEnrollment>(
      `SELECT * FROM (${enrollmentRows}) filtered ORDER BY ${order} LIMIT 10001`,
      enrollmentParams(query),
    );
    if (result.rows.length > 10000)
      throw new BadRequestException(
        'Hay más de 10.000 filas. Aplica filtros para descargar un archivo completo.',
      );
    await sendWorkbook(
      res,
      `esapiens-matriculas-${new Date().toISOString().slice(0, 10)}.xlsx`,
      'Matrículas',
      ['Estudiante', 'Materia', 'Estado', 'Fecha de matrícula (UTC)', 'Motivo'],
      result.rows.map((row) => [
        row.student,
        row.course,
        row.status,
        new Date(row.enrolledAt).toISOString(),
        row.reason,
      ]),
    );
  }

  @Get(':kind')
  @Header('Cache-Control', 'private, no-store')
  @Header('X-Content-Type-Options', 'nosniff')
  @ApiProduces(spreadsheetType)
  @ApiOperation({
    summary:
      'Excel de docentes o estudiantes, con filtros y alcance verificado de la sesión',
  })
  async export(
    @Param('kind') kind: string,
    @Query() query: ExportQuery,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    const user = await this.identity.authenticate(this.security.token(req));
    this.identity.authorize(
      user,
      query.role,
      query.role === 'docente' ? 'teaching.manage' : 'academic.read',
    );
    if (!['docentes.xlsx', 'estudiantes.xlsx'].includes(kind))
      throw new NotFoundException();
    if (query.role === 'docente' && kind !== 'estudiantes.xlsx')
      this.identity.authorize(user, 'administrador', 'academic.read');
    const accountStates = [
      'todos',
      'aprobado',
      'pendiente',
      'rechazado',
      'suspendido',
    ];
    const enrollmentStates = [
      'todos',
      'activa',
      'suspendida',
      'abandonada',
      'cancelada',
    ];
    if (
      !(query.role === 'docente' ? enrollmentStates : accountStates).includes(
        query.state,
      ) ||
      (query.role !== 'docente' && query.stage !== 'todos')
    )
      throw new BadRequestException('Estado no válido para esta exportación.');
    if (query.role === 'docente' && query.courseId) {
      const allowed = await this.db.query(
        'SELECT 1 FROM lms.curso_docentes WHERE docente_id=$1 AND curso_id=$2',
        [user.id, query.courseId],
      );
      if (!allowed.rowCount)
        throw new NotFoundException('Materia no disponible para este docente.');
    }
    let headers: string[];
    let rows: Record<string, ExcelCell>[];
    const params = [user.id, query.q, query.state, query.courseId ?? null];
    if (query.role === 'docente') {
      headers = [
        'Materia',
        'Estudiante',
        'Correo',
        'Estado de matrícula',
        'Progreso (%)',
        'Promedio tareas',
        'Mejor nota evaluación',
      ];
      const result = await this.db.query(
        `${progressCte} SELECT p.course AS materia,p.student AS estudiante,u.email::text AS correo,
        p."enrollmentStatus" AS estado,p.percent AS progreso,p."taskAverage" AS tareas,
        (SELECT max(e.nota)::float8 FROM lms.intentos_evaluacion e WHERE e.inscripcion_id=p.id AND e.estado='calificado') AS evaluacion
        FROM progress p JOIN lms.usuarios u ON u.id=p.estudiante_id WHERE ${progressStageCondition}
        ORDER BY lower(p.student),p.id LIMIT 10001`,
        [
          user.id,
          'docente',
          query.courseId ?? null,
          query.q,
          query.state,
          null,
          query.stage,
        ],
      );
      rows = result.rows;
    } else {
      const teacher = kind === 'docentes.xlsx';
      headers = teacher
        ? [
            'Nombre completo',
            'Correo',
            'Especialidad',
            'Estado',
            'Materias asignadas',
            'Número de materias',
          ]
        : [
            'Nombre completo',
            'Correo',
            'Estado',
            'Materias inscritas',
            'Cantidad de matrículas',
            'Progreso (%)',
          ];
      const result = await this.db.query(
        `SELECT u.nombres||' '||u.apellidos AS nombre,u.email::text AS correo,
        ${teacher ? "coalesce(p.especialidad,'') AS especialidad," : ''} u.estado,
        ${
          teacher
            ? `(SELECT string_agg(c.titulo,'; ' ORDER BY c.titulo) FROM lms.curso_docentes d JOIN lms.cursos c ON c.id=d.curso_id WHERE d.docente_id=u.id) AS materias,
        (SELECT count(*)::int FROM lms.curso_docentes d WHERE d.docente_id=u.id) AS cantidad`
            : `(SELECT string_agg(c.titulo,'; ' ORDER BY c.titulo) FROM lms.inscripciones i JOIN lms.cursos c ON c.id=i.curso_id WHERE i.estudiante_id=u.id) AS materias,
        (SELECT count(*)::int FROM lms.inscripciones i WHERE i.estudiante_id=u.id) AS cantidad,
        (SELECT round(100.0*count(*) FILTER(WHERE pl.completado_en IS NOT NULL)/nullif(count(*),0))::int FROM lms.inscripciones i JOIN lms.lecciones l ON l.curso_id=i.curso_id JOIN lms.modulos m ON m.id=l.modulo_id LEFT JOIN lms.progreso_lecciones pl ON pl.inscripcion_id=i.id AND pl.leccion_id=l.id WHERE i.estudiante_id=u.id AND i.estado='activa' AND l.publicada AND m.publicado) AS progreso`
        }
        FROM lms.usuarios u ${teacher ? 'LEFT JOIN lms.perfiles_docentes p ON p.usuario_id=u.id' : ''}
        WHERE EXISTS(SELECT 1 FROM lms.usuario_roles ur JOIN lms.roles r ON r.id=ur.rol_id WHERE ur.usuario_id=u.id AND r.codigo=$1)
        AND ($2::text='' OR strpos(lower(u.nombres||' '||u.apellidos||' '||u.email),lower($2))>0) AND ($3::text='todos' OR u.estado=$3)
        AND ($4::uuid IS NULL OR EXISTS(SELECT 1 FROM lms.${teacher ? 'curso_docentes' : 'inscripciones'} rel WHERE rel.${teacher ? 'docente_id' : 'estudiante_id'}=u.id AND rel.curso_id=$4))
        ORDER BY lower(u.apellidos),lower(u.nombres),u.id LIMIT 10001`,
        [teacher ? 'docente' : 'estudiante', ...params.slice(1)],
      );
      rows = result.rows;
    }
    if (rows.length > 10000)
      throw new BadRequestException(
        'Hay más de 10.000 filas. Aplica filtros para descargar un archivo completo.',
      );
    const title =
      query.role === 'docente'
        ? 'Mis estudiantes'
        : kind.startsWith('docentes')
          ? 'Docentes'
          : 'Estudiantes';
    const filename = `esapiens-${query.role === 'docente' ? 'mis-' : ''}${kind.replace('.xlsx', '')}-${new Date().toISOString().slice(0, 10)}.xlsx`;
    await sendWorkbook(
      res,
      filename,
      title,
      headers,
      rows.map((row) => Object.values(row)),
    );
  }
}
