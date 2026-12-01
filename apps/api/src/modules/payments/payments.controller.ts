import {
  Body,
  Controller,
  Get,
  Header,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { IdentitySecurityService } from '../identity/identity-security.service';
import { IdentityService } from '../identity/identity.service';
import {
  CreatePaymentOrderDto,
  ReviewTransferDto,
  SubmitTransferReceiptDto,
} from './payments.dto';
import { PaymentsService } from './payments.service';

@ApiTags('Payments & Transfers')
@ApiCookieAuth()
@Controller('api/v1/payments')
export class PaymentsController {
  constructor(
    private readonly paymentsService: PaymentsService,
    private readonly identity: IdentityService,
    private readonly security: IdentitySecurityService,
  ) {}

  private async user(req: Request, write = false) {
    if (write) this.security.checkOrigin(req);
    return this.identity.authenticate(this.security.token(req));
  }

  @Post('orders')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Crear orden idempotente con precio autorizado por el servidor',
  })
  async createOrder(@Req() req: Request, @Body() dto: CreatePaymentOrderDto) {
    return this.paymentsService.createOrder(await this.user(req, true), dto);
  }

  @Post('orders/:orderId/receipt')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Registrar referencia bancaria y adjuntar comprobante de transferencia/QR',
  })
  async submitReceipt(
    @Req() req: Request,
    @Param('orderId', ParseUUIDPipe) orderId: string,
    @Body() dto: SubmitTransferReceiptDto,
  ) {
    return this.paymentsService.submitReceipt(
      await this.user(req, true),
      orderId,
      dto,
    );
  }

  @Get(':id/receipt/download')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Descargar comprobante adjunto (solo propietario o administrador)',
  })
  async downloadReceipt(
    @Req() req: Request,
    @Param('id', ParseUUIDPipe) id: string,
    @Res() res: Response,
  ) {
    const file = await this.paymentsService.downloadReceipt(
      await this.user(req, false),
      id,
    );
    res.setHeader('Content-Type', file.mimeType);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${file.filename.replace(/["\r\n]/g, '')}"`,
    );
    res.send(file.data);
  }

  @Patch(':id/review')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Administrador: aprobar o rechazar transferencia y activar matrícula',
  })
  async reviewTransfer(
    @Req() req: Request,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReviewTransferDto,
  ) {
    return this.paymentsService.reviewTransfer(
      await this.user(req, true),
      id,
      dto,
    );
  }

  @Get('my-transfers')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Estudiante: listar historial propio de órdenes y transferencias',
  })
  async listMyTransfers(@Req() req: Request) {
    return this.paymentsService.listByUser(await this.user(req, false));
  }

  @Get('pending-reviews')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Administrador: listar transferencias pendientes de validación',
  })
  async listPendingReviews(@Req() req: Request) {
    return this.paymentsService.listPendingReviews(
      await this.user(req, false),
    );
  }
}
