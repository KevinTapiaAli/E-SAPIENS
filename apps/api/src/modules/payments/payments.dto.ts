import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBase64,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';

export class CreatePaymentOrderDto {
  @ApiProperty({
    example: '550e8400-e29b-41d4-a716-446655440000',
    description: 'ID del plan de acceso publicado en lms.planes_acceso',
  })
  @IsUUID()
  planId!: string;

  @ApiProperty({
    example: '660e8400-e29b-41d4-a716-446655440000',
    description: 'Clave de idempotencia de la operación (UUID)',
  })
  @IsUUID()
  operationId!: string;
}

export class SubmitTransferReceiptDto {
  @ApiProperty({
    example: 'TRF-2026-984512',
    description: 'Referencia bancaria única de la transferencia o QR',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  reference!: string;

  @ApiProperty({
    example: 'transferencia',
    enum: ['transferencia', 'qr', 'deposito'],
  })
  @IsIn(['transferencia', 'qr', 'deposito'])
  method!: 'transferencia' | 'qr' | 'deposito';

  @ApiProperty({ example: 'comprobante_pago.pdf' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  receiptFilename!: string;

  @ApiProperty({
    example: 'application/pdf',
    enum: ['application/pdf', 'image/png', 'image/jpeg'],
  })
  @IsIn(['application/pdf', 'image/png', 'image/jpeg'])
  receiptMimeType!: 'application/pdf' | 'image/png' | 'image/jpeg';

  @ApiProperty({
    description: 'Archivo comprobante codificado en Base64',
  })
  @IsString()
  @IsNotEmpty()
  @IsBase64()
  @MaxLength(1398104)
  receiptBase64!: string;
}

export class ReviewTransferDto {
  @ApiProperty({ enum: ['confirmar', 'rechazar'] })
  @IsIn(['confirmar', 'rechazar'])
  decision!: 'confirmar' | 'rechazar';

  @ApiPropertyOptional({
    example: 'El comprobante no coincide con el extracto bancario.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}
