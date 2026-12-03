import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { RateLimitedException } from '../../common/http/rate-limited.exception';
import { RedisService } from '../../infrastructure/redis/redis.service';

@Injectable()
export class AcademicWriteLimiter {
  constructor(private readonly redis: RedisService) {}
  async check(userId: string) {
    let window: { count: number; retryAfter: number };
    try {
      window = await this.redis.consumeWindow(`academic:write:${userId}`, 60);
    } catch {
      throw new ServiceUnavailableException(
        'No se pudo verificar el límite de operaciones. Intenta nuevamente.',
      );
    }
    if (window.count > 30)
      throw new RateLimitedException(
        'Demasiadas operaciones. Espera un minuto antes de continuar.',
        window.retryAfter,
      );
  }
}
