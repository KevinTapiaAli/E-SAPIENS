import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  Patch,
  Post,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCookieAuth,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { Response } from 'express';
import {
  CreatePaymentOrderDto,
  ReviewTransferDto,
  SubmitTransferReceiptDto,
} from './payments.dto';
import { PaymentsService } from './payments.service';

@ApiTags('Payments & Transfers')
@ApiCookieAuth()
@ApiBearerAuth()
@Controller('api/v1/payments')
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  private extractUserId(
    authHeader?: string,
    forwardedUserId?: string,
  ): string {
    if (forwardedUserId) {
      return forwardedUserId;
    }
    if (authHeader?.startsWith('Bearer ')) {
      const token = authHeader.slice(7);
      const parts = token.split('.');
      if (parts.length === 3) {
        try {
          const payload = JSON.parse(
            Buffer.from(parts[1], 'base64url').toString('utf8'),
          );
          if (payload?.sub) {
            return payload.sub;
          }
        } catch {
          throw new UnauthorizedException('Token JWT malformado.');
        }
      }
    }
    throw new UnauthorizedException(
      'Sesión o token JWT válido requerido para operar en el microservicio de pagos.',
    );
  }

  @Post('orders')
  @ApiOperation({
    summary: 'Crear orden de pago para inscripción a un curso',
  })
  createOrder(
    @Headers('authorization') auth: string,
    @Headers('x-user-id') userIdHeader: string,
    @Body() dto: CreatePaymentOrderDto,
  ) {
    const userId = this.extractUserId(auth, userIdHeader);
    return this.paymentsService.createOrder(userId, dto);
  }

  @Post(':id/receipt')
  @ApiOperation({
    summary: 'Subir comprobante de transferencia bancaria o QR',
  })
  submitReceipt(
    @Param('id') id: string,
    @Headers('authorization') auth: string,
    @Headers('x-user-id') userIdHeader: string,
    @Body() dto: SubmitTransferReceiptDto,
  ) {
    const userId = this.extractUserId(auth, userIdHeader);
    return this.paymentsService.submitReceipt(id, userId, dto);
  }

  @Get(':id/receipt/download')
  @ApiOperation({
    summary: 'Descargar comprobante de transferencia adjunto',
  })
  async downloadReceipt(@Param('id') id: string, @Res() res: Response) {
    const file = await this.paymentsService.downloadReceipt(id);
    res.setHeader('Content-Type', file.mimeType);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${file.filename}"`,
    );
    res.send(file.data);
  }

  @Patch(':id/review')
  @ApiOperation({
    summary:
      'Aprobar o rechazar transferencia y activar matrícula automáticamente',
  })
  reviewTransfer(
    @Param('id') id: string,
    @Headers('authorization') auth: string,
    @Headers('x-user-id') reviewerHeader: string,
    @Body() dto: ReviewTransferDto,
  ) {
    const reviewerId = this.extractUserId(auth, reviewerHeader);
    return this.paymentsService.reviewTransfer(id, reviewerId, dto);
  }

  @Get('my-transfers')
  @ApiOperation({
    summary: 'Listar historial de pagos y transferencias del estudiante',
  })
  listMyTransfers(
    @Headers('authorization') auth: string,
    @Headers('x-user-id') userIdHeader: string,
  ) {
    const userId = this.extractUserId(auth, userIdHeader);
    return this.paymentsService.listByUser(userId);
  }

  @Get('pending-reviews')
  @ApiOperation({
    summary: 'Listar transferencias pendientes de validación administrativa',
  })
  listPendingReviews(
    @Headers('authorization') auth: string,
    @Headers('x-user-id') userIdHeader: string,
  ) {
    this.extractUserId(auth, userIdHeader);
    return this.paymentsService.listPendingReviews();
  }
}
