import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsIn,
  IsUUID,
  Validate,
  ValidateNested,
  ValidatorConstraint,
  type ValidationArguments,
  type ValidatorConstraintInterface,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type { AttendanceState } from '@esapiens/contracts';
import { attendanceStates } from './attendance-rule';

export class AttendanceRoleQuery {
  @ApiProperty({ enum: ['administrador', 'docente'] })
  @IsIn(['administrador', 'docente'])
  role: 'administrador' | 'docente';
}

/** Justification is required (1-300 chars) for justificado and absent otherwise. */
@ValidatorConstraint({ name: 'attendanceJustification' })
class AttendanceJustificationRule implements ValidatorConstraintInterface {
  validate(value: unknown, args: ValidationArguments) {
    const { state } = args.object as AttendanceRecordDto;
    if (state !== 'justificado') return value === undefined || value === null;
    return typeof value === 'string' && value.length > 0 && value.length <= 300;
  }
  defaultMessage(args: ValidationArguments) {
    return (args.object as AttendanceRecordDto).state === 'justificado'
      ? 'La falta justificada requiere un motivo de 1 a 300 caracteres.'
      : 'Solo una falta justificada lleva justificación.';
  }
}

export class AttendanceRecordDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  studentId: string;

  @ApiProperty({ enum: attendanceStates })
  @IsIn(attendanceStates)
  state: AttendanceState;

  @ApiPropertyOptional({
    minLength: 1,
    maxLength: 300,
    description: 'Obligatoria solo cuando state es justificado.',
    example: 'Certificado médico',
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @Validate(AttendanceJustificationRule)
  justification?: string | null;
}

export class SaveAttendanceDto {
  @ApiProperty({ type: [AttendanceRecordDto], minItems: 1, maxItems: 300 })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(300)
  @ArrayUnique((r: AttendanceRecordDto) => r?.studentId)
  @ValidateNested({ each: true })
  @Type(() => AttendanceRecordDto)
  records: AttendanceRecordDto[];
}
