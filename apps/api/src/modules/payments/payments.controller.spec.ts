import { UnauthorizedException } from '@nestjs/common';
import { PaymentsController } from './payments.controller';
import { PaymentsService } from './payments.service';

describe('PaymentsController (Seguridad JWT y Rutas)', () => {
  let controller: PaymentsController;
  let service: jest.Mocked<PaymentsService>;

  beforeEach(() => {
    service = {
      createOrder: jest.fn(),
      submitReceipt: jest.fn(),
      downloadReceipt: jest.fn(),
      reviewTransfer: jest.fn(),
      listByUser: jest.fn(),
      listPendingReviews: jest.fn(),
    } as any;

    controller = new PaymentsController(service);
  });

  it('debe rechazar peticiones sin token JWT ni cabecera x-user-id', () => {
    expect(() =>
      controller.listMyTransfers(undefined as any, undefined as any),
    ).toThrow(UnauthorizedException);
  });

  it('debe extraer el usuario desde el payload del Bearer JWT', async () => {
    const header = Buffer.from(JSON.stringify({ alg: 'HS256' })).toString('base64url');
    const payload = Buffer.from(JSON.stringify({ sub: 'user-jwt-123' })).toString('base64url');
    const fakeJwt = `${header}.${payload}.signature`;

    service.listByUser.mockResolvedValueOnce([]);

    await controller.listMyTransfers(`Bearer ${fakeJwt}`, undefined as any);
    expect(service.listByUser).toHaveBeenCalledWith('user-jwt-123');
  });
});
