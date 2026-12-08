import { randomBytes, randomUUID } from 'node:crypto';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureHttp } from '../src/common/http/configure-http';
import { ContentServiceModule } from '../src/services/content.module';

/**
 * Disponibilidad por el gateway real con Redis local: readiness con un servicio
 * caído y catálogo con PostgreSQL inaccesible o inexistente.
 */
describe('Disponibilidad: readiness y base de datos no disponible (e2e)', () => {
  const token = randomBytes(32).toString('hex');
  const variables = [
    'INTERNAL_SERVICE_TOKEN',
    'CONTENT_SERVICE_URL',
    'ANALYTICS_SERVICE_URL',
    'IDENTITY_SERVICE_URL',
    'ACADEMIC_SERVICE_URL',
    'PAYMENTS_SERVICE_URL',
  ] as const;
  const environment = variables.map((name) => process.env[name]);
  const closeables: { close: () => Promise<unknown> }[] = [];
  let gateway: INestApplication;
  let stub: string;
  let closed: string;

  const listen = (server: Server) =>
    new Promise<string>((resolve) =>
      server.listen(0, '127.0.0.1', () =>
        resolve(`http://127.0.0.1:${(server.address() as AddressInfo).port}`),
      ),
    );

  /** Servicio de contenido real con una DATABASE_URL de prueba. */
  async function contentService(databaseUrl: string): Promise<string> {
    const moduleRef = await Test.createTestingModule({
      imports: [ContentServiceModule],
    })
      .overrideProvider(ConfigService)
      .useValue(
        new ConfigService({
          DATABASE_URL: databaseUrl,
          INTERNAL_SERVICE_TOKEN: token,
          APP_ENV: 'test',
          NODE_ENV: 'test',
        }),
      )
      .compile();
    const app = moduleRef.createNestApplication();
    configureHttp(app);
    await app.listen(0, '127.0.0.1');
    closeables.push(app);
    return `http://127.0.0.1:${(app.getHttpServer().address() as AddressInfo).port}`;
  }

  beforeAll(async () => {
    process.env.INTERNAL_SERVICE_TOKEN = token;
    // Servicios sanos simulados: solo responden al readiness interno.
    const healthy = createServer((req, res) => {
      res.setHeader('content-type', 'application/json');
      res.end(
        req.url === '/api/v1/health/ready' &&
          req.headers['x-internal-service-token'] === token
          ? JSON.stringify({ status: 'ok' })
          : '{}',
      );
    });
    stub = await listen(healthy);
    closeables.push({
      close: () => new Promise((resolve) => healthy.close(resolve)),
    });
    // Puerto reservado y liberado: nadie escucha ahí.
    const probe = createServer();
    closed = await listen(probe);
    await new Promise((resolve) => probe.close(resolve));
    for (const name of variables.slice(2)) process.env[name] = stub;
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    gateway = moduleRef.createNestApplication();
    configureHttp(gateway);
    await gateway.init();
  }, 30000);

  afterAll(async () => {
    if (gateway) await gateway.close();
    for (const item of closeables) await item.close();
    variables.forEach((name, index) => {
      if (environment[index] === undefined) delete process.env[name];
      else process.env[name] = environment[index];
    });
  });

  it('el 503 del readiness lista las seis dependencias con pagos en up', async () => {
    process.env.CONTENT_SERVICE_URL = closed;
    const response = await request(gateway.getHttpServer())
      .get('/api/v1/health/ready')
      .expect('Content-Type', /application\/problem\+json/)
      .expect(503);
    expect(response.body.code).toBe('DEPENDENCY_UNAVAILABLE');
    expect(response.body.dependencies).toEqual({
      content: { status: 'down' },
      analytics: { status: 'up' },
      identity: { status: 'up' },
      academic: { status: 'up' },
      payments: { status: 'up' },
      redis: { status: 'up' },
    });
  }, 30000);

  it('con PostgreSQL detenido el catálogo responde 503 DATABASE_UNAVAILABLE con Retry-After', async () => {
    const port = new URL(closed).port;
    const content = await contentService(
      `postgresql://esapiens:sin-clave@127.0.0.1:${port}/esapiens`,
    );
    // Directo al servicio de dominio y a través del gateway.
    const direct = await request(content)
      .get('/api/v1/courses')
      .set('x-internal-service-token', token)
      .expect('Content-Type', /application\/problem\+json/)
      .expect(503);
    expect(direct.headers['retry-after']).toBe('30');
    expect(direct.body.code).toBe('DATABASE_UNAVAILABLE');
    process.env.CONTENT_SERVICE_URL = content;
    for (const path of ['/api/v1/courses', '/api/v1/library']) {
      const response = await request(gateway.getHttpServer())
        .get(path)
        .expect('Content-Type', /application\/problem\+json/)
        .expect(503);
      expect(response.headers['retry-after']).toBe('30');
      expect(response.body).toMatchObject({
        status: 503,
        code: 'DATABASE_UNAVAILABLE',
      });
      expect(response.text).not.toMatch(/127\.0\.0\.1|ECONNREFUSED|SELECT/);
    }
  }, 30000);

  it('con la base borrada (3D000) el catálogo también responde 503', async () => {
    const url = new URL(process.env.DATABASE_URL ?? '');
    if (!['localhost', '127.0.0.1', '[::1]'].includes(url.hostname))
      throw new Error('Availability E2E requires a local test database.');
    url.pathname = `/esapiens_inexistente_${randomUUID().slice(0, 8)}`;
    process.env.CONTENT_SERVICE_URL = await contentService(url.toString());
    for (const path of ['/api/v1/courses', '/api/v1/library']) {
      const response = await request(gateway.getHttpServer())
        .get(path)
        .expect(503);
      expect(response.headers['retry-after']).toBe('30');
      expect(response.body.code).toBe('DATABASE_UNAVAILABLE');
      expect(response.text).not.toContain('esapiens_inexistente');
    }
  }, 30000);
});
