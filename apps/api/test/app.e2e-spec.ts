import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureHttp } from '../src/common/http/configure-http';
import { ServiceClient } from '../src/infrastructure/services/service-client';

describe('E-SAPIENS Health (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      // This suite checks core dependencies; workers are not started by the suite.
      .overrideProvider(ServiceClient)
      .useValue({ request: async () => ({ status: 'ok' }) })
      .compile();

    app = moduleFixture.createNestApplication();

    configureHttp(app);

    await app.init();
  });

  afterAll(async () => {
    await app?.close();
  });

  it('GET /api/v1/health debe responder 200', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/health')
      .expect(200);

    expect(response.body.status).toBe('ok');
    expect(response.body.service).toBe('esapiens-api');
    expect(response.body.timestamp).toBeDefined();
  });

  it('GET /api/v1/health/ready debe validar servicios y Redis', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/health/ready')
      .expect(200);

    expect(response.body.status).toBe('ok');

    expect(response.body.dependencies.identity).toEqual({ status: 'up' });
    expect(response.body.dependencies.academic).toEqual({ status: 'up' });
    expect(response.body.dependencies.payments).toEqual({ status: 'up' });

    expect(response.body.dependencies.redis).toEqual({
      status: 'up',
    });
  });

  it('GET /api/v1/no-existe debe devolver el formato global de error', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/no-existe')
      .set('X-Request-Id', 'e2e-request-001')
      .expect(404);

    expect(response.headers['content-type']).toMatch(
      /application\/problem\+json/,
    );
    expect(response.body).toEqual({
      type: 'about:blank',
      title: 'Not Found',
      status: 404,
      detail: 'Cannot GET /api/v1/no-existe',
      instance: 'urn:esapiens:request:e2e-request-001',
      code: 'NOT_FOUND',
      requestId: 'e2e-request-001',
    });

    expect(response.headers['x-request-id']).toBe('e2e-request-001');
  });

  it('identifica el campo del DTO sin incluir el valor recibido', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/courses?limit=valor-invalido')
      .expect('Content-Type', /application\/problem\+json/)
      .expect(400);
    expect(response.body).toMatchObject({
      status: 400,
      code: 'VALIDATION_ERROR',
      requestId: response.headers['x-request-id'],
      errors: expect.arrayContaining([
        { field: 'limit', message: expect.any(String) },
      ]),
    });
    expect(response.text).not.toContain('valor-invalido');
  });
});
