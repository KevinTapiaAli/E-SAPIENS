import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { SessionUser } from '@esapiens/contracts';
import { PaymentsService } from './payments.service';

describe('PaymentsService', () => {
  const mockClient = { query: jest.fn() };
  const mockDb = {
    query: jest.fn(),
    transaction: jest.fn(async (work: (c: typeof mockClient) => Promise<any>) =>
      work(mockClient),
    ),
  };
  const mockIdentity = {
    authorize: jest.fn(),
  };
  const mockConfig = {
    get: jest.fn(),
  };

  const studentUser: SessionUser = {
    id: 'student-1',
    email: 'est@ucb.edu.bo',
    roles: ['estudiante'],
    permissions: ['classroom.study'],
  } as any;

  const adminUser: SessionUser = {
    id: 'admin-1',
    email: 'admin@ucb.edu.bo',
    roles: ['administrador_general'],
    permissions: ['commerce.manage'],
  } as any;

  let service: PaymentsService;

  beforeEach(() => {
    jest.clearAllMocks();
    mockConfig.get.mockReturnValue('Banco Unión CTA 1-000000');
    service = new PaymentsService(
      mockDb as any,
      mockIdentity as any,
      mockConfig as any,
    );
  });

  it('debe bloquear creación de órdenes si PAYMENT_INSTRUCTIONS no está configurado (503)', async () => {
    mockConfig.get.mockReturnValue('');

    await expect(
      service.createOrder(studentUser, {
        planId: 'plan-1',
        operationId: 'op-1',
      }),
    ).rejects.toThrow(ServiceUnavailableException);
  });

  it('debe crear orden idempotente dentro de una transacción con PoolClient', async () => {
    mockClient.query
      .mockResolvedValueOnce({ rows: [{ id: 'student-1' }] }) // FOR UPDATE usuario
      .mockResolvedValueOnce({ rowCount: 0, rows: [] }) // existing order
      .mockResolvedValueOnce({ rowCount: 1, rows: [{ id: 'plan-1' }] }) // plan activo
      .mockResolvedValueOnce({ rowCount: 0, rows: [] }) // sin orden pendiente
      .mockResolvedValueOnce({}) // set_config
      .mockResolvedValueOnce({}); // lms.crear_orden

    const res = await service.createOrder(studentUser, {
      planId: 'plan-1',
      operationId: 'op-1',
    });

    expect(res.id).toBe('op-1');
    expect(mockDb.transaction).toHaveBeenCalledTimes(1);
  });

  it('debe rechazar descarga de comprobante si el usuario no es propietario ni administrador (403)', async () => {
    mockDb.query.mockResolvedValueOnce({
      rows: [
        {
          usuario_id: 'otro-estudiante',
          comprobante_nombre: 'voucher.pdf',
          comprobante_mime: 'application/pdf',
          comprobante_datos: Buffer.from('pdf'),
        },
      ],
    });

    await expect(service.downloadReceipt(studentUser, 'pay-1')).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('denies receipt access to an academic director even with stale financial permission', async () => {
    mockDb.query.mockResolvedValueOnce({
      rows: [{ usuario_id: 'other', comprobante_datos: Buffer.from('pdf') }],
    });
    await expect(
      service.downloadReceipt(
        { ...adminUser, roles: ['administrador'] },
        'pay-1',
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('debe impedir que un administrador apruebe su propia orden (403)', async () => {
    mockClient.query
      .mockResolvedValueOnce({ rowCount: 1, rows: [{ orden_id: 'ord-1' }] })
      .mockResolvedValueOnce({
        rowCount: 1,
        rows: [{ id: 'ord-1', usuario_id: 'admin-1', estado: 'pendiente' }],
      });

    await expect(
      service.reviewTransfer(adminUser, 'pay-1', { decision: 'confirmar' }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('debe confirmar pago usando el cliente transaccional y validar existencia', async () => {
    mockClient.query.mockResolvedValueOnce({ rowCount: 0, rows: [] });

    await expect(
      service.reviewTransfer(adminUser, 'pay-404', { decision: 'confirmar' }),
    ).rejects.toThrow(NotFoundException);
  });

  it('rejects a file whose signature does not match its declared format', async () => {
    await expect(
      service.submitReceipt(studentUser, 'order', {
        reference: 'test',
        method: 'transferencia',
        receiptFilename: 'fake.pdf',
        receiptMimeType: 'application/pdf',
        receiptBase64: Buffer.from('<html>not a PDF</html>').toString('base64'),
      }),
    ).rejects.toThrow('El archivo no coincide');
    expect(mockDb.transaction).not.toHaveBeenCalled();
  });

  it('debe rechazar referencias bancarias duplicadas con ConflictException (409)', async () => {
    mockClient.query.mockRejectedValueOnce({ code: '23505' });

    await expect(
      service.submitReceipt(studentUser, 'ord-1', {
        reference: 'TRF-DUP',
        method: 'transferencia',
        receiptFilename: 'voucher.pdf',
        receiptMimeType: 'application/pdf',
        receiptBase64: Buffer.from('%PDF-1.4 test').toString('base64'),
      }),
    ).rejects.toThrow(ConflictException);
  });
});
