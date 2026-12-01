import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Min,
} from 'class-validator';

export enum PaymentMethodEnum {
  BANK_TRANSFER = 'BANK_TRANSFER',
  QR = 'QR',
  GATEWAY = 'GATEWAY',
}

export class CreatePaymentOrderDto {
  @ApiProperty({
    example: '550e8400-e29b-41d4-a716-446655440000',
    description: 'ID del curso al que el estudiante desea inscribirse',
  })
  @IsUUID()
  courseId!: string;

  @ApiProperty({
    example: 250.0,
    description: 'Monto total a pagar por la inscripción',
  })
  @IsNumber()
  @Min(0)
  amount!: number;

  @ApiPropertyOptional({
    enum: PaymentMethodEnum,
    default: PaymentMethodEnum.BANK_TRANSFER,
    description: 'Método elegido (Transferencia bancaria, QR o Pasarela)',
  })
  @IsOptional()
  @IsEnum(PaymentMethodEnum)
  paymentMethod?: PaymentMethodEnum;
}

export class SubmitTransferReceiptDto {
  @ApiProperty({
    example: 'TRF-2026-984512',
    description: 'Número de referencia u operación bancaria única',
  })
  @IsString()
  @IsNotEmpty()
  bankReference!: string;

  @ApiProperty({
    example: 'comprobante_transferencia.pdf',
    description: 'Nombre original del archivo comprobante',
  })
  @IsString()
  @IsNotEmpty()
  receiptFilename!: string;

  @ApiProperty({
    example: 'application/pdf',
    description: 'Tipo MIME del archivo (application/pdf, image/png, image/jpeg)',
  })
  @IsString()
  @IsNotEmpty()
  receiptMimeType!: string;

  @ApiProperty({
    description: 'Contenido del comprobante codificado en Base64',
  })
  @IsString()
  @IsNotEmpty()
  receiptBase64!: string;
}

export class ReviewTransferDto {
  @ApiProperty({
    enum: ['APPROVED', 'REJECTED'],
    description: 'Decisión administrativa sobre la transferencia',
  })
  @IsEnum(['APPROVED', 'REJECTED'])
  decision!: 'APPROVED' | 'REJECTED';

  @ApiPropertyOptional({
    example: 'El monto transferido no coincide con el costo del curso.',
    description: 'Motivo obligatorio si la decisión es REJECTED',
  })
  @IsOptional()
  @IsString()
  rejectionReason?: string;
}
