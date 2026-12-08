import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../../app.module';
import { RedisService } from '../../infrastructure/redis/redis.service';
import { configureHttp } from './configure-http';
import { setupApiSwagger } from './swagger';

describe('Problem Details at the gateway', () => {
  let app: INestApplication;
  const problemType = /application\/problem\+json/;

  beforeAll(async () => {
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(RedisService)
      .useValue({ readiness: async () => 'PONG' })
      .overrideProvider(ConfigService)
      .useValue(
        new ConfigService({
          APP_URL: 'http://localhost:3000',
          INTERNAL_SERVICE_TOKEN: 'test-key-for-problem-details'.repeat(2),
          NODE_ENV: 'test',
        }),
      )
      .compile();
    app = module.createNestApplication();
    configureHttp(app);
    setupApiSwagger(app);
    await app.init();
  });

  afterEach(() => jest.restoreAllMocks());
  afterAll(async () => app.close());

  it.each(['/api/v1/identity/login', '/api/v1/payments/orders'])(
    'hides the JSON parser message for malformed bodies on %s',
    async (path) => {
      const response = await request(app.getHttpServer())
        .post(path)
        .set('Content-Type', 'application/json')
        .send('{"email":')
        .expect(400)
        .expect('Content-Type', problemType);
      expect(response.body).toMatchObject({
        status: 400,
        code: 'INVALID_JSON',
        detail: 'La solicitud contiene un JSON inválido.',
      });
      expect(response.text).not.toMatch(/Unexpected|JSON input|position/i);
    },
  );

  it('correlates simultaneous typed and proxied failures with their own requests', async () => {
    const calls = jest
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async (url, options) => {
        const id = new Headers(options?.headers).get('x-request-id');
        const href =
          typeof url === 'string'
            ? url
            : url instanceof URL
              ? url.href
              : url.url;
        if (href.includes('/identity/')) {
          return Response.json(
            {
              detail: 'Revisa el correo.',
              code: 'VALIDATION_ERROR',
              requestId: id,
              errors: [{ field: 'email', message: 'Correo inválido.' }],
            },
            { status: 400 },
          );
        }
        return Response.json(
          {
            status: 400,
            detail: 'La materia no existe.',
            code: 'COURSE_NOT_FOUND',
            requestId: id,
          },
          { status: 404 },
        );
      });

    const [identity, course] = await Promise.all([
      request(app.getHttpServer())
        .post('/api/v1/identity/login')
        .set('X-Request-Id', 'auth-operation')
        .send({})
        .expect('Content-Type', problemType)
        .expect(400),
      request(app.getHttpServer())
        .get('/api/v1/courses/ausente')
        .set('X-Request-Id', 'content-operation')
        .expect('Content-Type', problemType)
        .expect(404),
    ]);
    expect(identity.body).toMatchObject({
      detail: 'Revisa el correo.',
      status: 400,
      code: 'VALIDATION_ERROR',
      requestId: 'auth-operation',
      instance: 'urn:esapiens:request:auth-operation',
      errors: [{ field: 'email', message: 'Correo inválido.' }],
    });
    expect(course.body).toMatchObject({
      status: 404,
      code: 'COURSE_NOT_FOUND',
      requestId: 'content-operation',
    });
    expect(identity.headers['x-request-id']).toBe('auth-operation');
    expect(course.headers['x-request-id']).toBe('content-operation');
    expect(
      calls.mock.calls.map(([, options]) =>
        new Headers(options?.headers).get('x-request-id'),
      ),
    ).toEqual(expect.arrayContaining(['auth-operation', 'content-operation']));
  });

  it('keeps an upstream 500 safe even if the body contains internal details', async () => {
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(
      Response.json(
        {
          error: {
            code: 'PRIVATE_CODE',
            message: 'private connection details',
            details: { host: 'database' },
          },
        },
        { status: 500 },
      ),
    );
    const result = await request(app.getHttpServer())
      .get('/api/v1/identity/me')
      .expect('Content-Type', problemType)
      .expect(500);
    expect(result.body).toMatchObject({
      code: 'INTERNAL_SERVER_ERROR',
      detail: 'Ocurrió un error interno.',
    });
    expect(result.text).not.toMatch(/private|database|PRIVATE_CODE/);
  });

  it('propaga 503 DATABASE_UNAVAILABLE y Retry-After de un servicio, sin convertirlo en 500', async () => {
    jest.spyOn(globalThis, 'fetch').mockImplementation(
      async () =>
        new Response(
          JSON.stringify({
            type: 'about:blank',
            title: 'Service Unavailable',
            status: 503,
            detail: 'La base de datos no está disponible en este momento.',
            code: 'DATABASE_UNAVAILABLE',
          }),
          {
            status: 503,
            headers: {
              'content-type': 'application/problem+json',
              'retry-after': '30',
            },
          },
        ),
    );
    // Catálogo (ServiceClient.request) y dominio proxificado (DomainProxyController).
    for (const path of ['/api/v1/courses', '/api/v1/academic/courses']) {
      const result = await request(app.getHttpServer())
        .get(path)
        .expect('Content-Type', problemType)
        .expect(503);
      expect(result.headers['retry-after']).toBe('30');
      expect(result.body).toMatchObject({
        status: 503,
        code: 'DATABASE_UNAVAILABLE',
      });
    }
  });

  it('returns problem responses for unavailable services and for the aggregated document', async () => {
    jest
      .spyOn(globalThis, 'fetch')
      .mockRejectedValue(new Error('private connection details'));
    for (const [path, code] of [
      ['/api/v1/identity/me', 'IDENTITY_SERVICE_UNAVAILABLE'],
      ['/api/v1/health/ready', 'DEPENDENCY_UNAVAILABLE'],
      ['/api/docs-json', 'OPENAPI_UNAVAILABLE'],
    ]) {
      const result = await request(app.getHttpServer())
        .get(path)
        .expect('Content-Type', problemType)
        .expect(503);
      expect(result.body).toMatchObject({
        code,
        requestId: result.headers['x-request-id'],
      });
      expect(result.text).not.toContain('private connection details');
      if (path.endsWith('/ready'))
        expect(result.body.dependencies).toEqual({
          content: { status: 'down' },
          analytics: { status: 'down' },
          identity: { status: 'down' },
          academic: { status: 'down' },
          payments: { status: 'down' },
          redis: { status: 'up' },
        });
    }
  });
});
