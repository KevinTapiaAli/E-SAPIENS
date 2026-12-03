import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { configureHttp } from '../../common/http/configure-http';
import { GlobalExceptionFilter } from '../../common/http/filters/global-exception.filter';
import { IdentityService } from '../identity/identity.service';
import { IdentitySecurityService } from '../identity/identity-security.service';
import { PaymentsController } from './payments.controller';
import { PaymentsService } from './payments.service';

describe('Receipt HTTP boundaries', () => {
  let app: INestApplication;
  const submitReceipt = jest.fn(async () => ({ paymentId: 'test' }));
  const path =
    '/api/v1/payments/orders/550e8400-e29b-41d4-a716-446655440000/receipt';
  const payload = (size: number) => ({
    reference: 'test-ref',
    method: 'transferencia',
    receiptFilename: 'receipt.pdf',
    receiptMimeType: 'application/pdf',
    receiptBase64: Buffer.alloc(size, 32).toString('base64'),
  });
  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [PaymentsController],
      providers: [
        { provide: PaymentsService, useValue: { submitReceipt } },
        {
          provide: IdentityService,
          useValue: { authenticate: async () => ({ id: 'test' }) },
        },
        {
          provide: IdentitySecurityService,
          useValue: { checkOrigin: () => undefined, token: () => 'test' },
        },
      ],
    }).compile();
    app = module.createNestApplication();
    configureHttp(app);
    app.useGlobalFilters(new GlobalExceptionFilter());
    await app.init();
  });
  afterAll(async () => {
    await app.close();
  });
  beforeEach(() => {
    submitReceipt.mockClear();
  });
  it('accepts a receipt above the default 100 KB JSON limit', async () => {
    await request(app.getHttpServer())
      .post(path)
      .send(payload(200000))
      .expect(201);
    expect(submitReceipt).toHaveBeenCalledTimes(1);
  });
  it('rejects invalid base64 before reaching the service', async () => {
    await request(app.getHttpServer())
      .post(path)
      .send({ ...payload(10), receiptBase64: 'invalid%%%' })
      .expect(400);
    expect(submitReceipt).not.toHaveBeenCalled();
  });
  it('rejects oversized DTOs and HTTP bodies', async () => {
    await request(app.getHttpServer())
      .post(path)
      .send(payload(1048580))
      .expect(400);
    await request(app.getHttpServer())
      .post(path)
      .send(payload(1300000))
      .expect(413);
    expect(submitReceipt).not.toHaveBeenCalled();
  });
});
