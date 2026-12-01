import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { PaymentsService } from './payments.service';
import { PaymentMethodEnum } from './payments.dto';

describe('PaymentsService', () => {
  const mockDb = {
    query: jest.fn(),
  };

  let service: PaymentsService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new PaymentsService(mockDb as any);
  });

  it('debe crear una orden de pago en estado PENDING', async () => {
    mockDb.query.mockResolvedValueOnce({
      rows: [
        {
          id: 'pay-001',
          user_id: 'user-001',
          course_id: 'course-001',
          amount: 250,
          currency: 'BOB',
          payment_method: 'BANK_TRANSFER',
          status: 'PENDING',
        },
      ],
    });

    const result = await service.createOrder('user-001', {
      courseId: 'course-001',
      amount: 250,
      paymentMethod: PaymentMethodEnum.BANK_TRANSFER,
    });

    expect(result.status).toBe('PENDING');
    expect(result.id).toBe('pay-001');
    expect(mockDb.query).toHaveBeenCalledTimes(1);
  });

  it('debe registrar el comprobante en Base64 y pasar el estado a UNDER_REVIEW', async () => {
    mockDb.query.mockResolvedValueOnce({
      rowCount: 1,
      rows: [
        {
          id: 'pay-001',
          status: 'UNDER_REVIEW',
          bank_reference: 'TRF-2026-100',
          receipt_filename: 'comprobante.pdf',
        },
      ],
    });

    const result = await service.submitReceipt('pay-001', 'user-001', {
      bankReference: 'TRF-2026-100',
      receiptFilename: 'comprobante.pdf',
      receiptMimeType: 'application/pdf',
      receiptBase64: Buffer.from('contenido-pdf-prueba').toString('base64'),
    });

    expect(result.status).toBe('UNDER_REVIEW');
    expect(result.bank_reference).toBe('TRF-2026-100');
  });

  it('debe lanzar ConflictException si la referencia bancaria ya existe', async () => {
    mockDb.query.mockRejectedValueOnce({ code: '23505' });

    await expect(
      service.submitReceipt('pay-001', 'user-001', {
        bankReference: 'TRF-DUPLICADA',
        receiptFilename: 'comprobante.pdf',
        receiptMimeType: 'application/pdf',
        receiptBase64: Buffer.from('contenido-pdf').toString('base64'),
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('debe aprobar la transferencia y activar la matrícula en una transacción ACID', async () => {
    mockDb.query
      .mockResolvedValueOnce({}) // BEGIN
      .mockResolvedValueOnce({
        rows: [
          {
            id: 'pay-001',
            user_id: 'user-001',
            course_id: 'course-001',
            status: 'APPROVED',
          },
        ],
      }) // UPDATE payment_transfers
      .mockResolvedValueOnce({}) // INSERT enrollments
      .mockResolvedValueOnce({}); // COMMIT

    const result = await service.reviewTransfer('pay-001', 'admin-001', {
      decision: 'APPROVED',
    });

    expect(result.status).toBe('APPROVED');
    expect(mockDb.query).toHaveBeenNthCalledWith(1, 'BEGIN');
    expect(mockDb.query).toHaveBeenLastCalledWith('COMMIT');
  });

  it('debe ejecutar ROLLBACK si el pago no está en revisión al aprobar', async () => {
    mockDb.query
      .mockResolvedValueOnce({}) // BEGIN
      .mockResolvedValueOnce({ rows: [] }) // No encontrado
      .mockResolvedValueOnce({}); // ROLLBACK

    await expect(
      service.reviewTransfer('pay-inexistente', 'admin-001', {
        decision: 'APPROVED',
      }),
    ).rejects.toThrow(NotFoundException);

    expect(mockDb.query).toHaveBeenLastCalledWith('ROLLBACK');
  });

  it('debe exigir motivo si la transferencia es rechazada', async () => {
    await expect(
      service.reviewTransfer('pay-001', 'admin-001', {
        decision: 'REJECTED',
      }),
    ).rejects.toThrow(BadRequestException);
  });
});
