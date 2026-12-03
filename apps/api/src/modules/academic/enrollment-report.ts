import { BadRequestException } from '@nestjs/common';
import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsIn,
  IsOptional,
  IsUUID,
  Matches,
} from 'class-validator';
import { AcademicListQuery } from './academic.dto';

const isoDay = /^20\d{2}-\d{2}-\d{2}$/;
const states = ['todos', 'activa', 'suspendida', 'abandonada', 'cancelada'];
const orders = {
  id: 'id',
  date: '"enrolledAt"',
  student: 'lower(student)',
  course: 'lower(course)',
};

export class EnrollmentReportQuery extends AcademicListQuery {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  courseId?: string;

  @ApiPropertyOptional({ enum: states, default: 'todos' })
  @IsIn(states)
  state = 'todos';

  @ApiPropertyOptional({
    format: 'date',
    description: 'Primer día incluido, en UTC.',
  })
  @IsOptional()
  @Matches(isoDay)
  @IsDateString({ strict: true })
  from?: string;

  @ApiPropertyOptional({
    format: 'date',
    description: 'Último día incluido, en UTC.',
  })
  @IsOptional()
  @Matches(isoDay)
  @IsDateString({ strict: true })
  to?: string;

  @ApiPropertyOptional({ enum: Object.keys(orders), default: 'id' })
  @IsIn(Object.keys(orders))
  sort: keyof typeof orders = 'id';

  @ApiPropertyOptional({ enum: ['asc', 'desc'], default: 'asc' })
  @IsIn(['asc', 'desc'])
  direction = 'asc';
}

export const enrollmentRows = `SELECT i.id,u.nombres||' '||u.apellidos AS student,c.titulo AS course,
  i.estado AS status,i.inscrito_en AS "enrolledAt",i.motivo AS reason
  FROM lms.inscripciones i JOIN lms.usuarios u ON u.id=i.estudiante_id JOIN lms.cursos c ON c.id=i.curso_id
  WHERE ($1::text='' OR strpos(lower(u.nombres||' '||u.apellidos||' '||c.titulo),lower($1))>0)
    AND ($2::uuid IS NULL OR c.id=$2) AND ($3::text='todos' OR i.estado=$3)
    AND ($4::date IS NULL OR i.inscrito_en>=($4::date::timestamp AT TIME ZONE 'UTC'))
    AND ($5::date IS NULL OR i.inscrito_en<(($5::date+1)::timestamp AT TIME ZONE 'UTC'))`;

export function enrollmentParams(
  query: Pick<
    EnrollmentReportQuery,
    'q' | 'courseId' | 'state' | 'from' | 'to'
  >,
) {
  if (query.from && query.to && query.from > query.to)
    throw new BadRequestException({
      code: 'INVALID_ENROLLMENT_PERIOD',
      message: 'La fecha inicial debe ser anterior o igual a la fecha final.',
    });
  return [
    query.q ?? '',
    query.courseId ?? null,
    query.state ?? 'todos',
    query.from ?? null,
    query.to ?? null,
  ];
}

export function enrollmentOrder(query: EnrollmentReportQuery) {
  const key = orders[query.sort] ?? orders.id;
  const desc = query.direction === 'desc';
  const direction = desc ? 'DESC' : 'ASC';
  const keys = key === orders.id ? 'id' : `${key},id`;
  return {
    order:
      key === orders.id
        ? `id ${direction}`
        : `${key} ${direction},id ${direction}`,
    cursor: `(${keys})${desc ? '<' : '>'}(SELECT ${keys} FROM filtered WHERE id=$6::uuid)`,
  };
}
