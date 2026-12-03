import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { PaymentsController } from './payments.controller';

describe('PaymentsController (Autenticación de Sesión y Autorización)', () => {
  const mockService = {
    createOrder: jest.fn(),
    submitReceipt: jest.fn(),
    downloadReceipt: jest.fn(),
    reviewTransfer: jest.fn(),
    listByUser: jest.fn(),
    listPendingReviews: jest.fn(),
  };
  const mockIdentity = {
    authenticate: jest.fn(),
  };
  const mockSecurity = {
    checkOrigin: jest.fn(),
    token: jest.fn(),
  };

  let controller: PaymentsController;

  beforeEach(() => {
    jest.clearAllMocks();
    controller = new PaymentsController(
      mockService as any,
      mockIdentity as any,
      mockSecurity as any,
    );
  });

  it('debe rechazar peticiones sin cookie de sesión válida (401)', async () => {
    mockSecurity.token.mockReturnValue(undefined);
    mockIdentity.authenticate.mockRejectedValueOnce(
      new UnauthorizedException('Sesión requerida.'),
    );

    await expect(controller.listMyTransfers({} as any)).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('debe rechazar revisión administrativa si Identity niega rol administrador (403)', async () => {
    mockSecurity.token.mockReturnValue('session-token');
    mockIdentity.authenticate.mockResolvedValueOnce({
      id: 'student-1',
      roles: ['estudiante'],
    });
    mockService.reviewTransfer.mockRejectedValueOnce(
      new ForbiddenException('Rol administrador requerido.'),
    );

    await expect(
      controller.reviewTransfer({} as any, 'pay-1', {
        decision: 'confirmar',
      }),
    ).rejects.toThrow(ForbiddenException);
  });
});
