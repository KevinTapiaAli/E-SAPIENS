import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../../app.module';
import { RedisService } from '../../infrastructure/redis/redis.service';
import { configureGatewayCors } from './gateway-cors';
import { configureHttp } from './configure-http';

describe('CORS del gateway', () => {
  it.each([
    ['development', 'http://localhost:3000', 'http://localhost:4100', true],
    ['development', 'http://127.0.0.1:13000', 'http://127.0.0.1:14100', true],
    [
      'production',
      'https://portal.example.test',
      'https://localhost:4100',
      false,
    ],
  ] as const)(
    'con %s en %s',
    async (environment, appOrigin, swaggerOrigin, allowSwagger) => {
      const module = await Test.createTestingModule({ imports: [AppModule] })
        .overrideProvider(ConfigService)
        .useValue(
          new ConfigService({
            APP_URL: appOrigin,
            SWAGGER_ORIGIN: swaggerOrigin,
            NODE_ENV: environment,
          }),
        )
        .overrideProvider(RedisService)
        .useValue({})
        .compile();
      const app = module.createNestApplication();
      try {
        configureHttp(app);
        configureGatewayCors(app);
        await app.init();
        const health = () => request(app.getHttpServer()).get('/api/v1/health');
        for (const origin of [
          appOrigin,
          ...(allowSwagger ? [swaggerOrigin] : []),
        ]) {
          const result = await request(app.getHttpServer())
            .options('/api/v1/identity/login')
            .set('Origin', origin)
            .set('Access-Control-Request-Method', 'POST')
            .set('Access-Control-Request-Headers', 'content-type')
            .expect(204);
          expect(result.headers['access-control-allow-origin']).toBe(origin);
          expect(result.headers['access-control-allow-credentials']).toBe(
            'true',
          );
          expect(result.headers['access-control-allow-headers']).toBe(
            'Content-Type,X-Request-Id',
          );
          expect(result.headers.vary).toContain('Origin');
          const actual = await health().set('Origin', origin).expect(200);
          expect(actual.headers['access-control-allow-origin']).toBe(origin);
          expect(actual.headers['access-control-expose-headers']).toContain(
            'X-Request-Id',
          );
        }

        for (const origin of [
          'null',
          'https://otro.example.test',
          ...(allowSwagger ? [] : [swaggerOrigin]),
        ]) {
          const rejected = await request(app.getHttpServer())
            .options('/api/v1/identity/login')
            .set('Origin', origin)
            .set('Access-Control-Request-Method', 'POST')
            .expect(404);
          expect(rejected.headers['content-type']).toMatch(
            /application\/problem\+json/,
          );
          expect(
            rejected.headers['access-control-allow-origin'],
          ).toBeUndefined();
          expect(
            rejected.headers['access-control-allow-credentials'],
          ).toBeUndefined();
          expect(rejected.headers.vary).toContain('Origin');
        }
        expect(
          (await health().expect(200)).headers['access-control-allow-origin'],
        ).toBeUndefined();
      } finally {
        await app.close();
      }
    },
  );
});
