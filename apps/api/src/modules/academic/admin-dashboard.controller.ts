import { Controller, Get, Header, Query, Req } from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiOperation,
  ApiPropertyOptional,
  ApiTags,
} from '@nestjs/swagger';
import { IsIn, IsOptional, IsUUID } from 'class-validator';
import type { Request } from 'express';
import { DatabaseService } from '../../infrastructure/database/database.service';
import { IdentityService } from '../identity/identity.service';
import { IdentitySecurityService } from '../identity/identity-security.service';
import {
  studentActivitySql,
  withoutEnabledTeacher,
} from '../analytics/dashboard.queries';
import { enrollmentParams, enrollmentRows } from './enrollment-report';

export class AdminDashboardQuery {
  @ApiPropertyOptional({ enum: ['7', '30', '90'], default: '30' })
  @IsIn(['7', '30', '90'])
  days = '30';

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  courseId?: string;
}

@ApiTags('Administration')
@ApiCookieAuth()
@Controller('academic/dashboard')
export class AdminDashboardController {
  constructor(
    private readonly db: DatabaseService,
    private readonly identity: IdentityService,
    private readonly security: IdentitySecurityService,
  ) {}

  @Get()
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({
    summary:
      'Indicadores, distribución y evolución académica calculados desde PostgreSQL',
  })
  async dashboard(@Req() req: Request, @Query() query: AdminDashboardQuery) {
    const user = await this.identity.authenticate(this.security.token(req));
    this.identity.authorize(user, 'administrador', 'dashboard.admin');
    this.identity.authorize(user, 'administrador', 'academic.read');
    const generatedAt = new Date().toISOString();
    const midnight = Date.parse(`${generatedAt.slice(0, 10)}T00:00:00Z`);
    const days = Number(query.days);
    const from = new Date(midnight - days * 86400000)
      .toISOString()
      .slice(0, 10);
    const to = new Date(midnight - 86400000).toISOString().slice(0, 10);
    const result = await this.db.query(
      `WITH activity AS (${studentActivitySql}), latest AS (
      SELECT DISTINCT ON(tarea_id,inscripcion_id) nota FROM lms.entregas_tarea ORDER BY tarea_id,inscripcion_id,numero DESC
    ), enrollment_scope AS (${enrollmentRows}), weeks AS (
      SELECT greatest(d::date,$4::date) AS start,least(d::date+6,$5::date) AS finish
      FROM generate_series(date_trunc('week',$4::date::timestamp),$5::date::timestamp,interval '7 days') d
    ) SELECT jsonb_build_object(
      'students',(SELECT count(*) FROM lms.usuarios u WHERE EXISTS(SELECT 1 FROM lms.usuario_roles ur JOIN lms.roles r ON r.id=ur.rol_id WHERE ur.usuario_id=u.id AND r.codigo='estudiante')),
      'teachers',(SELECT count(*) FROM lms.usuarios u WHERE EXISTS(SELECT 1 FROM lms.usuario_roles ur JOIN lms.roles r ON r.id=ur.rol_id WHERE ur.usuario_id=u.id AND r.codigo='docente')),
      'administrators',(SELECT count(*) FROM lms.usuarios u WHERE EXISTS(SELECT 1 FROM lms.usuario_roles ur JOIN lms.roles r ON r.id=ur.rol_id WHERE ur.usuario_id=u.id AND r.codigo IN ('administrador','administrador_general'))),
      'courses',(SELECT count(*) FROM lms.cursos WHERE estado='publicado'),
      'enrollments',(SELECT count(*) FROM lms.inscripciones WHERE estado='activa'),
      'requests',(SELECT count(*) FROM lms.solicitudes_inscripcion WHERE estado='pendiente')+CASE WHEN $6::boolean THEN (SELECT count(*) FROM lms.usuarios WHERE estado='pendiente') ELSE 0 END,
      'pendingAccounts',CASE WHEN $6::boolean THEN (SELECT count(*) FROM lms.usuarios WHERE estado='pendiente') ELSE null END,
      'pendingEnrollmentRequests',(SELECT count(*) FROM lms.solicitudes_inscripcion WHERE estado='pendiente'),
      'unassignedCourses',(SELECT count(*) FROM lms.cursos c WHERE estado='publicado' AND ${withoutEnabledTeacher}),
      'activeStudents',(SELECT count(DISTINCT a.id) FROM activity a JOIN lms.inscripciones i ON i.id=a.enrollment_id JOIN lms.usuarios u ON u.id=i.estudiante_id WHERE a.at>=now()-interval '30 days' AND a.at<=now() AND i.estado='activa' AND u.estado='aprobado'),
      'evaluations',(SELECT count(*) FROM lms.intentos_evaluacion WHERE estado IN ('entregado','calificado')),
      'pendingGrading',(SELECT count(*) FROM latest WHERE nota IS NULL),
      'activity',(SELECT count(*) FROM activity WHERE at>=now()-interval '30 days' AND at<=now()),
      'payments',CASE WHEN $7::boolean THEN (SELECT count(*) FROM lms.pagos WHERE estado='pendiente') ELSE 0 END
    ) AS counts,
    jsonb_build_object(
      'total',(SELECT count(*)::int FROM enrollment_scope),
      'states',coalesce((SELECT jsonb_agg(s ORDER BY s.label) FROM (SELECT status AS label,count(*)::int AS value FROM enrollment_scope GROUP BY status) s),'[]'),
      'weeks',(SELECT jsonb_agg(jsonb_build_object('from',w.start,'to',w.finish,'value',(
        SELECT count(*)::int FROM enrollment_scope e WHERE (e."enrolledAt" AT TIME ZONE 'UTC')::date BETWEEN w.start AND w.finish
      )) ORDER BY w.start) FROM weeks w),
      'courses',coalesce((SELECT jsonb_agg(jsonb_build_object('id',id,'title',titulo) ORDER BY lower(titulo),id) FROM lms.cursos),'[]')
    ) AS "enrollmentReport",
    coalesce((SELECT jsonb_agg(x ORDER BY x.label) FROM (SELECT c.titulo AS label,count(DISTINCT i.estudiante_id)::int AS value FROM lms.cursos c LEFT JOIN lms.inscripciones i ON i.curso_id=c.id AND i.estado='activa' WHERE c.estado='publicado' GROUP BY c.id ORDER BY c.titulo LIMIT 10) x),'[]') AS "studentsByCourse",
    coalesce((SELECT jsonb_agg(x ORDER BY x.label) FROM (SELECT estado AS label,count(*)::int AS value FROM lms.inscripciones GROUP BY estado) x),'[]') AS "enrollmentStates",
    coalesce((SELECT jsonb_agg(x ORDER BY x.label) FROM (SELECT u.nombres||' '||u.apellidos AS label,count(d.curso_id)::int AS value FROM lms.usuarios u LEFT JOIN lms.curso_docentes d ON d.docente_id=u.id WHERE EXISTS(SELECT 1 FROM lms.usuario_roles ur JOIN lms.roles r ON r.id=ur.rol_id WHERE ur.usuario_id=u.id AND r.codigo='docente') GROUP BY u.id ORDER BY label LIMIT 10) x),'[]') AS "teacherCourses",
    (SELECT jsonb_agg(jsonb_build_object('label',to_char(d,'DD/MM'),'value',(SELECT count(*) FROM activity a WHERE a.at>=d AND a.at<d+interval '1 day')) ORDER BY d) FROM generate_series(date_trunc('day',now())-interval '13 days',date_trunc('day',now()),interval '1 day') d) AS "academicActivity",
    (SELECT jsonb_agg(jsonb_build_object('label',to_char(d,'DD/MM'),'value',(SELECT count(*) FROM lms.inscripciones i WHERE i.inscrito_en>=d AND i.inscrito_en<d+interval '7 days')) ORDER BY d) FROM generate_series(date_trunc('week',now())-interval '7 weeks',date_trunc('week',now()),interval '7 days') d) AS "enrollmentTrend"`,
      [
        ...enrollmentParams({
          courseId: query.courseId,
          from,
          to,
          state: 'todos',
        }),
        user.permissions.includes('identity.review'),
        user.roles.includes('administrador_general') &&
          user.permissions.includes('commerce.manage'),
      ],
    );
    return {
      ...result.rows[0],
      generatedAt,
      enrollmentPeriod: { days, from, to },
    };
  }
}
