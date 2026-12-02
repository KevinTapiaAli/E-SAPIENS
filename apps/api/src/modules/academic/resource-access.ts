import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import type { ResourceKind } from '@esapiens/contracts';

const resourceKinds = ['material', 'tarea'];

export class ResourceAccessQuery {
  @ApiPropertyOptional({ enum: resourceKinds })
  @IsOptional()
  @IsIn(resourceKinds)
  kind?: ResourceKind;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  resourceId?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  enrollmentId?: string;

  @ApiPropertyOptional({ maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string;

  @ApiPropertyOptional({ maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  resourceQ?: string;
}

export class GrantResourceAccessDto {
  @ApiProperty({ enum: resourceKinds })
  @IsIn(resourceKinds)
  kind: ResourceKind;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  resourceId: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  enrollmentId: string;
}

export const resourceTables = {
  material: {
    table: 'materiales_docentes',
    column: 'material_id',
    published: 'publicado',
  },
  tarea: { table: 'tareas', column: 'tarea_id', published: 'publicada' },
} as const;

export function resourceAccessState(kind: ResourceKind, lock = false) {
  const { table, column, published } = resourceTables[kind];
  return `SELECT r.id,r.titulo AS title,u.nombres||' '||u.apellidos AS student,r.${published} AS published,
    i.estado='activa' AND lms.puede_acceder_modulo(i.estudiante_id,r.modulo_id) AS "moduleAvailable",
    EXISTS(SELECT 1 FROM lms.accesos_recurso_docente x WHERE x.inscripcion_id=i.id AND x.${column}=r.id) AS individual,
    ${kind === 'tarea' ? 'r.fecha_limite' : 'NULL::timestamptz'} AS "dueAt",
    ${kind === 'tarea' ? 'r.admite_tardia' : 'false'} AS "allowLate"
    FROM lms.${table} r JOIN lms.inscripciones i ON i.curso_id=r.curso_id JOIN lms.usuarios u ON u.id=i.estudiante_id
    WHERE r.curso_id=$1 AND r.id=$2 AND i.id=$3 ${lock ? 'FOR SHARE OF r,i,u' : ''}`;
}

// Individual publication stays within the institution's module access rules.
export function individualPublication(kind: ResourceKind, alias: 'a' | 't') {
  const { column, published } = resourceTables[kind];
  return `(${alias}.${published} OR EXISTS(SELECT 1 FROM lms.accesos_recurso_docente x
    JOIN lms.inscripciones i ON i.id=x.inscripcion_id
    WHERE x.${column}=${alias}.id AND i.estudiante_id=$1 AND i.estado='activa'))`;
}

export const taskPublishedForSubmission = `(t.publicada OR EXISTS(SELECT 1 FROM lms.accesos_recurso_docente x
  WHERE x.tarea_id=t.id AND x.inscripcion_id=e.inscripcion_id))`;
