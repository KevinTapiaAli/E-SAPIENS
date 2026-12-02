import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsDateString,
  IsInt,
  IsOptional,
  IsUUID,
  Matches,
  Max,
  Min,
} from 'class-validator';
import type {
  SessionUser,
  TeacherDelivery,
  TeacherDeliveryReport,
} from '@esapiens/contracts';
import { DatabaseService } from '../../infrastructure/database/database.service';
import { taskPublishedForSubmission } from './resource-access';
import { IdentityService } from '../identity/identity.service';

const day = /^20\d{2}-\d{2}-\d{2}$/;
const pageSize = 8;
const exportLimit = 10_000;

export class DeliveryFilters {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  courseId?: string;

  @ApiPropertyOptional({
    format: 'date',
    description: 'Primer día de entrega en la zona horaria de la cuenta.',
  })
  @IsOptional()
  @Matches(day)
  @IsDateString({ strict: true })
  from?: string;

  @ApiPropertyOptional({
    format: 'date',
    description: 'Último día de entrega, incluido.',
  })
  @IsOptional()
  @Matches(day)
  @IsDateString({ strict: true })
  to?: string;
}

export class DeliveryReportQuery extends DeliveryFilters {
  @ApiPropertyOptional({ default: 1, minimum: 1, maximum: 100_000 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100_000)
  page = 1;
}

// Elegir el intento vigente antes de aplicar el periodo evita contar reenvíos como entregas adicionales.
const deliveryScope = `WITH assigned AS (
  SELECT c.id AS "courseId",c.titulo AS course
  FROM lms.curso_docentes d JOIN lms.cursos c ON c.id=d.curso_id WHERE d.docente_id=$1
), selected AS (
  SELECT * FROM assigned WHERE $2::uuid IS NULL OR "courseId"=$2
), latest AS (
  SELECT DISTINCT ON(e.tarea_id,e.inscripcion_id) e.id,e.tarea_id AS "taskId",t.titulo AS task,
    c."courseId",c.course,u.nombres||' '||u.apellidos AS student,e.entregado_en AS "submittedAt",
    e.numero AS attempt,e.nota::float8 AS grade
  FROM selected c JOIN lms.tareas t ON t.curso_id=c."courseId"
  JOIN lms.entregas_tarea e ON e.tarea_id=t.id
  JOIN lms.inscripciones i ON i.id=e.inscripcion_id
  JOIN lms.usuarios u ON u.id=i.estudiante_id
  WHERE ${taskPublishedForSubmission} ORDER BY e.tarea_id,e.inscripcion_id,e.numero DESC
), filtered AS (
  SELECT * FROM latest
  WHERE ($3::date IS NULL OR "submittedAt">=($3::date::timestamp AT TIME ZONE $5))
    AND ($4::date IS NULL OR "submittedAt"<(($4::date+1)::timestamp AT TIME ZONE $5))
)`;
const allowedCourse = `($2::uuid IS NULL OR EXISTS(SELECT 1 FROM selected)) AS allowed`;
const deliveryOrder = `(grade IS NOT NULL),CASE WHEN grade IS NULL THEN "submittedAt" END,"submittedAt" DESC,id`;

@Injectable()
export class TeacherDeliveriesService {
  constructor(
    private readonly db: DatabaseService,
    private readonly identity: IdentityService,
  ) {}

  private params(user: SessionUser, query: DeliveryFilters) {
    this.identity.authorize(user, 'docente', 'teaching.manage');
    if (query.from && query.to && query.from > query.to)
      throw new BadRequestException({
        code: 'INVALID_DELIVERY_PERIOD',
        message: 'La fecha inicial debe ser anterior o igual a la fecha final.',
      });
    return [
      user.id,
      query.courseId ?? null,
      query.from ?? null,
      query.to ?? null,
      user.timeZone,
    ];
  }

  private requireCourse(allowed: boolean) {
    if (!allowed)
      throw new NotFoundException({
        code: 'COURSE_NOT_ASSIGNED',
        message: 'Materia no disponible para este docente.',
      });
  }

  async report(
    user: SessionUser,
    query: DeliveryReportQuery,
  ): Promise<TeacherDeliveryReport> {
    const result = await this.db.query<
      Omit<TeacherDeliveryReport, 'page' | 'pageSize'> & { allowed: boolean }
    >(
      `${deliveryScope}, counts AS (
        SELECT c."courseId",c.course,
          count(f.id) FILTER(WHERE f.grade IS NULL)::int AS pending,
          count(f.id) FILTER(WHERE f.grade IS NOT NULL)::int AS graded
        FROM selected c LEFT JOIN filtered f ON f."courseId"=c."courseId"
        GROUP BY c."courseId",c.course
      ) SELECT ${allowedCourse},
        coalesce((SELECT jsonb_agg(a ORDER BY lower(a.course),a."courseId") FROM assigned a),'[]') AS courses,
        coalesce((SELECT jsonb_agg(c ORDER BY c.pending DESC,lower(c.course),c."courseId") FROM counts c),'[]') AS counts,
        coalesce((SELECT jsonb_agg(p ORDER BY ${deliveryOrder}) FROM (
          SELECT * FROM filtered ORDER BY ${deliveryOrder} LIMIT $6 OFFSET $7
        ) p),'[]') AS rows,
        (SELECT count(*)::int FROM filtered) AS total`,
      [...this.params(user, query), pageSize, (query.page - 1) * pageSize],
    );
    const { allowed, ...report } = result.rows[0];
    this.requireCourse(allowed);
    return { ...report, page: query.page, pageSize };
  }

  async export(
    user: SessionUser,
    query: DeliveryFilters,
  ): Promise<TeacherDelivery[]> {
    const result = await this.db.query<{
      allowed: boolean;
      rows: TeacherDelivery[];
    }>(
      `${deliveryScope} SELECT ${allowedCourse},
        coalesce((SELECT jsonb_agg(p ORDER BY ${deliveryOrder}) FROM (
          SELECT * FROM filtered ORDER BY ${deliveryOrder} LIMIT $6
        ) p),'[]') AS rows`,
      [...this.params(user, query), exportLimit + 1],
    );
    const { allowed, rows } = result.rows[0];
    this.requireCourse(allowed);
    if (rows.length > exportLimit)
      throw new BadRequestException(
        'Hay más de 10.000 filas. Acota el periodo para descargar un Excel completo.',
      );
    return rows;
  }
}
