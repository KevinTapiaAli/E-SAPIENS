import { Test } from '@nestjs/testing';
import { ArgumentsHost, ServiceUnavailableException } from '@nestjs/common';
import { GlobalExceptionFilter } from '../../common/http/filters/global-exception.filter';
import { HealthController } from './health.controller';
import { DatabaseService } from '../../infrastructure/database/database.service';
import { RedisService } from '../../infrastructure/redis/redis.service';
import { ServiceClient } from '../../infrastructure/services/service-client';

describe('HealthController', () => {
  let controller: HealthController;

  const databaseServiceMock = {
    ping: jest.fn(),
  };

  const redisServiceMock = {
    readiness: jest.fn(),
  };
  const servicesMock = { request: jest.fn() };

  beforeEach(async () => {
    jest.clearAllMocks();
    servicesMock.request.mockResolvedValue({ status: 'ok' });

    const moduleRef = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [
        {
          provide: ServiceClient,
          useValue: servicesMock,
        },
        {
          provide: DatabaseService,
          useValue: databaseServiceMock,
        },
        {
          provide: RedisService,
          useValue: redisServiceMock,
        },
      ],
    }).compile();

    controller = moduleRef.get<HealthController>(HealthController);
  });

  describe('check', () => {
    it('debe indicar que la API está activa', () => {
      const result = controller.check();

      expect(result.status).toBe('ok');
      expect(result.service).toBe('esapiens-api');
      expect(result.timestamp).toBeDefined();
    });
  });

  describe('readiness', () => {
    it('devuelve 503 si un servicio interno no responde', async () => {
      databaseServiceMock.ping.mockResolvedValue({ database: 'esapiens' });
      redisServiceMock.readiness.mockResolvedValue('PONG');
      servicesMock.request.mockRejectedValueOnce(new Error('Unavailable'));
      await expect(controller.readiness()).rejects.toBeInstanceOf(
        ServiceUnavailableException,
      );
    });
    it('devuelve 503 con pagos en down si el servicio de pagos no responde', async () => {
      redisServiceMock.readiness.mockResolvedValue('PONG');
      servicesMock.request.mockImplementation((service: string) =>
        service === 'payments'
          ? Promise.reject(new Error('Unavailable'))
          : Promise.resolve({ status: 'ok' }),
      );
      const error = await controller.readiness().catch((e: unknown) => e);
      expect(error).toBeInstanceOf(ServiceUnavailableException);
      expect(
        (error as ServiceUnavailableException).getResponse(),
      ).toMatchObject({
        code: 'DEPENDENCY_UNAVAILABLE',
        dependencies: {
          payments: { status: 'down' },
          identity: { status: 'up' },
          redis: { status: 'up' },
        },
      });
    });
    it.each([
      'content',
      'analytics',
      'identity',
      'academic',
      'payments',
      'redis',
    ])(
      'el 503 serializado lista las seis dependencias con %s caída',
      async (down) => {
        redisServiceMock.readiness.mockImplementation(() =>
          down === 'redis'
            ? Promise.reject(new Error('REDIS_UNAVAILABLE'))
            : Promise.resolve('PONG'),
        );
        servicesMock.request.mockImplementation((service: string) =>
          service === down
            ? Promise.reject(new Error('Unavailable'))
            : Promise.resolve({ status: 'ok' }),
        );
        const error = await controller.readiness().catch((e: unknown) => e);
        // Pasa por el mismo filtro global que serializa la respuesta HTTP.
        const headers = new Map<string, string>([['X-Request-Id', 'req-1']]);
        const res = {
          body: undefined as unknown,
          statusCode: 0,
          getHeader: (name: string) => headers.get(name),
          setHeader: (name: string, value: string) => headers.set(name, value),
          status(code: number) {
            this.statusCode = code;
            return this;
          },
          type() {
            return this;
          },
          json(body: unknown) {
            this.body = body;
            return this;
          },
        };
        new GlobalExceptionFilter().catch(error, {
          switchToHttp: () => ({ getResponse: () => res }),
        } as unknown as ArgumentsHost);
        expect(res.statusCode).toBe(503);
        const expected = Object.fromEntries(
          [
            'content',
            'analytics',
            'identity',
            'academic',
            'payments',
            'redis',
          ].map((name) => [name, { status: name === down ? 'down' : 'up' }]),
        );
        expect(res.body).toMatchObject({
          code: 'DEPENDENCY_UNAVAILABLE',
          dependencies: expected,
        });
        expect(
          Object.keys((res.body as { dependencies: object }).dependencies),
        ).toHaveLength(6);
      },
    );
    it('debe indicar PostgreSQL y Redis disponibles', async () => {
      databaseServiceMock.ping.mockResolvedValue({
        database: 'esapiens',
      });

      redisServiceMock.readiness.mockResolvedValue('PONG');

      const result = await controller.readiness();

      expect(result.status).toBe('ok');

      expect(result.dependencies.identity).toEqual({ status: 'up' });
      expect(result.dependencies.academic).toEqual({ status: 'up' });
      expect(result.dependencies.payments).toEqual({ status: 'up' });
      expect(servicesMock.request).toHaveBeenCalledWith(
        'payments',
        'health/ready',
      );

      expect(result.dependencies.redis).toEqual({
        status: 'up',
      });
    });
  });
});
