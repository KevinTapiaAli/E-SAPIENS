import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { RedisService } from '../../infrastructure/redis/redis.service';
import { ServiceClient } from '../../infrastructure/services/service-client';
import type { READINESS_DEPENDENCIES } from '../../common/http/problem-details';

type Readiness = Record<
  (typeof READINESS_DEPENDENCIES)[number],
  { status: 'up' | 'down' }
>;

@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(
    private readonly redisService: RedisService,
    private readonly services: ServiceClient,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'Comprobar que la API está activa',
  })
  check() {
    return {
      status: 'ok',
      service: 'esapiens-api',
      timestamp: new Date().toISOString(),
    };
  }

  @Get('ready')
  @ApiOperation({
    summary:
      'Comprobar gateway, PostgreSQL, Redis, contenido, analítica, identidad, académico y pagos',
  })
  async readiness() {
    const [
      identityResult,
      academicResult,
      redisResult,
      contentResult,
      analyticsResult,
      paymentsResult,
    ] = await Promise.allSettled([
      this.services.request<{ status: string }>('identity', 'health/ready'),
      this.services.request<{ status: string }>('academic', 'health/ready'),
      this.redisService.readiness(),
      this.services.request<{ status: string }>('content', 'health/ready'),
      this.services.request<{ status: string }>('analytics', 'health/ready'),
      this.services.request<{ status: string }>('payments', 'health/ready'),
    ]);

    const identityUp =
      identityResult.status === 'fulfilled' &&
      identityResult.value.status === 'ok';
    const academicUp =
      academicResult.status === 'fulfilled' &&
      academicResult.value.status === 'ok';

    const redisUp =
      redisResult.status === 'fulfilled' && redisResult.value === 'PONG';
    const contentUp =
      contentResult.status === 'fulfilled' &&
      contentResult.value.status === 'ok';
    const analyticsUp =
      analyticsResult.status === 'fulfilled' &&
      analyticsResult.value.status === 'ok';
    const paymentsUp =
      paymentsResult.status === 'fulfilled' &&
      paymentsResult.value.status === 'ok';
    const ready =
      identityUp &&
      academicUp &&
      redisUp &&
      contentUp &&
      analyticsUp &&
      paymentsUp;

    const response = {
      status: ready ? 'ok' : 'error',
      service: 'esapiens-api',
      dependencies: {
        content: { status: contentUp ? 'up' : 'down' },
        analytics: { status: analyticsUp ? 'up' : 'down' },
        identity: { status: identityUp ? 'up' : 'down' },
        academic: { status: academicUp ? 'up' : 'down' },
        payments: { status: paymentsUp ? 'up' : 'down' },
        redis: {
          status: redisUp ? 'up' : 'down',
        },
      } satisfies Readiness,
      timestamp: new Date().toISOString(),
    };

    if (!ready) {
      throw new ServiceUnavailableException({
        code: 'DEPENDENCY_UNAVAILABLE',
        message: 'Una dependencia de E-SAPIENS no está disponible.',
        dependencies: response.dependencies,
      });
    }

    return response;
  }
}
