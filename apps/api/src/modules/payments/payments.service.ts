import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DatabaseService } from '../../infrastructure/database/database.service';
import {
  CreatePaymentOrderDto,
  ReviewTransferDto,
  SubmitTransferReceiptDto,
} from './payments.dto';

@Injectable()
export class PaymentsService {
  constructor(private readonly db: DatabaseService) {}

  async createOrder(userId: string, dto: CreatePaymentOrderDto) {
    const result = await this.db.query(
      `INSERT INTO payment_transfers (user_id, course_id, amount, payment_method, status)
       VALUES ($1, $2, $3, $4, 'PENDING')
       RETURNING id, user_id, course_id, amount, currency, payment_method, status, created_at`,
      [userId, dto.courseId, dto.amount, dto.paymentMethod ?? 'BANK_TRANSFER'],
    );
    return result.rows[0];
  }

  async submitReceipt(
    paymentId: string,
    userId: string,
    dto: SubmitTransferReceiptDto,
  ) {
    const buffer = Buffer.from(dto.receiptBase64, 'base64');
    if (buffer.length === 0) {
      throw new BadRequestException(
        'El archivo de comprobante está vacío o mal codificado.',
      );
    }

    try {
      const result = await this.db.query(
        `UPDATE payment_transfers
         SET bank_reference = $1,
             receipt_filename = $2,
             receipt_mime_type = $3,
             receipt_data = $4,
             status = 'UNDER_REVIEW',
             updated_at = NOW()
         WHERE id = $5 AND user_id = $6 AND status IN ('PENDING', 'REJECTED')
         RETURNING id, status, bank_reference, receipt_filename, updated_at`,
        [
          dto.bankReference,
          dto.receiptFilename,
          dto.receiptMimeType,
          buffer,
          paymentId,
          userId,
        ],
      );

      if (result.rowCount === 0) {
        throw new NotFoundException(
          'Orden de pago no encontrada o ya fue procesada.',
        );
      }
      return result.rows[0];
    } catch (error: any) {
      if (error?.code === '23505') {
        throw new ConflictException(
          'Ese número de referencia bancaria ya fue registrado anteriormente.',
        );
      }
      throw error;
    }
  }

  async downloadReceipt(paymentId: string) {
    const result = await this.db.query(
      `SELECT receipt_filename, receipt_mime_type, receipt_data
       FROM payment_transfers
       WHERE id = $1`,
      [paymentId],
    );

    const row = result.rows[0];
    if (!row || !row.receipt_data) {
      throw new NotFoundException(
        'No existe un comprobante adjunto para este pago.',
      );
    }

    return {
      filename: row.receipt_filename,
      mimeType: row.receipt_mime_type,
      data: row.receipt_data as Buffer,
    };
  }

  async reviewTransfer(
    paymentId: string,
    reviewerId: string,
    dto: ReviewTransferDto,
  ) {
    if (dto.decision === 'REJECTED' && !dto.rejectionReason) {
      throw new BadRequestException(
        'Debe especificar el motivo del rechazo.',
      );
    }

    await this.db.query('BEGIN');
    try {
      const paymentRes = await this.db.query(
        `UPDATE payment_transfers
         SET status = $1,
             rejection_reason = $2,
             reviewed_by = $3,
             reviewed_at = NOW(),
             updated_at = NOW()
         WHERE id = $4 AND status = 'UNDER_REVIEW'
         RETURNING id, user_id, course_id, status`,
        [dto.decision, dto.rejectionReason ?? null, reviewerId, paymentId],
      );

      const payment = paymentRes.rows[0];
      if (!payment) {
        throw new NotFoundException('El pago no está en estado de revisión.');
      }

      if (dto.decision === 'APPROVED') {
        await this.db.query(
          `INSERT INTO enrollments (user_id, course_id, status)
           VALUES ($1, $2, 'ACTIVE')
           ON CONFLICT (user_id, course_id) DO UPDATE SET status = 'ACTIVE'`,
          [payment.user_id, payment.course_id],
        );
      }

      await this.db.query('COMMIT');
      return payment;
    } catch (err) {
      await this.db.query('ROLLBACK');
      throw err;
    }
  }

  async listByUser(userId: string) {
    const result = await this.db.query(
      `SELECT id, course_id, amount, currency, payment_method, bank_reference, receipt_filename, status, rejection_reason, created_at
       FROM payment_transfers
       WHERE user_id = $1
       ORDER BY created_at DESC`,
      [userId],
    );
    return result.rows;
  }

  async listPendingReviews() {
    const result = await this.db.query(
      `SELECT id, user_id, course_id, amount, currency, payment_method, bank_reference, receipt_filename, status, created_at
       FROM payment_transfers
       WHERE status = 'UNDER_REVIEW'
       ORDER BY created_at ASC`,
    );
    return result.rows;
  }
}
