import { createHash } from 'node:crypto';
import {
  ForbiddenException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request, Response } from 'express';
import { RateLimitedException } from '../../common/http/rate-limited.exception';
import { RedisService } from '../../infrastructure/redis/redis.service';
import {
  isSessionToken,
  SESSION_LIFETIME_SECONDS,
} from './session-jwt.service';
import {
  internalClientIp,
  type TrustedRequest,
} from '../../services/trusted-request';

export const tokenDigest = (token: string) =>
  createHash('sha256').update(token).digest('hex');

@Injectable()
export class IdentitySecurityService {
  private readonly logger = new Logger(IdentitySecurityService.name);
  private lastFailureLog = 0;
  readonly origin: string;
  readonly secure: boolean;
  readonly cookieName: string;
  readonly swaggerOrigin?: string;

  constructor(
    config: ConfigService,
    private readonly redis: RedisService,
  ) {
    const appUrl = config.get<string>('APP_URL');
    if (!appUrl) throw new Error('APP_URL is required for web identity');
    const url = new URL(appUrl);
    this.origin = url.origin;
    this.secure = url.protocol === 'https:';
    if (
      !['http:', 'https:'].includes(url.protocol) ||
      url.username ||
      url.password ||
      (!this.secure &&
        !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) ||
      (config.get('NODE_ENV') === 'production' && !this.secure)
    ) {
      throw new Error('APP_URL must use HTTPS outside local development');
    }
    this.cookieName = this.secure
      ? '__Host-esapiens_session'
      : 'esapiens_session';

    // Swagger es otro cliente local explícito, no una excepción a CSRF.
    const swaggerOrigin = config.get<string>('SWAGGER_ORIGIN');
    if (swaggerOrigin && config.get('NODE_ENV') !== 'production') {
      let swaggerUrl: URL;
      try {
        swaggerUrl = new URL(swaggerOrigin);
      } catch {
        throw new Error('SWAGGER_ORIGIN must be a local HTTP(S) origin');
      }
      if (
        !['http:', 'https:'].includes(swaggerUrl.protocol) ||
        !['localhost', '127.0.0.1', '[::1]'].includes(swaggerUrl.hostname) ||
        !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ||
        swaggerOrigin !== swaggerUrl.origin ||
        swaggerUrl.protocol !== url.protocol
      ) {
        throw new Error(
          'SWAGGER_ORIGIN must be a local origin using the APP_URL protocol',
        );
      }
      this.swaggerOrigin = swaggerUrl.origin;
    }
  }

  acceptsOrigin(origin?: string): boolean {
    return (
      origin !== undefined &&
      (origin === this.origin || origin === this.swaggerOrigin)
    );
  }

  checkOrigin(request: Request): void {
    if (
      !this.acceptsOrigin(request.headers.origin) ||
      (request.headers['sec-fetch-site'] &&
        request.headers['sec-fetch-site'] !== 'same-origin')
    ) {
      throw new ForbiddenException({
        code: 'ORIGIN_NOT_ALLOWED',
        message: 'Origen de la solicitud no permitido.',
      });
    }
  }

  token(request: Request): string | undefined {
    const value = request.headers.cookie
      ?.split(';')
      .map((part) => part.trim())
      .find((part) => part.startsWith(`${this.cookieName}=`))
      ?.slice(this.cookieName.length + 1);
    return isSessionToken(value) ? value : undefined;
  }

  setCookie(response: Response, token: string): void {
    response.cookie(this.cookieName, token, {
      httpOnly: true,
      secure: this.secure,
      sameSite: 'lax',
      path: '/',
      maxAge: SESSION_LIFETIME_SECONDS * 1000,
    });
  }

  clearCookie(response: Response): void {
    response.clearCookie(this.cookieName, {
      httpOnly: true,
      secure: this.secure,
      sameSite: 'lax',
      path: '/',
    });
  }

  /** subject: correo (login, registro) o id de usuario (cambio de contraseña). */
  async limit(
    request: Request,
    purpose: 'login' | 'register' | 'password',
    subject: string,
  ): Promise<void> {
    let account: { count: number; retryAfter: number };
    let address: { count: number; retryAfter: number };
    try {
      [account, address] = await Promise.all([
        this.redis.consumeWindow(
          `identity:${purpose}:account:${tokenDigest(subject)}`,
          900,
        ),
        this.redis.consumeWindow(
          `identity:${purpose}:address:${tokenDigest((request as TrustedRequest)[internalClientIp] ?? request.ip ?? 'unknown')}`,
          900,
        ),
      ]);
    } catch (error: unknown) {
      if (Date.now() - this.lastFailureLog > 30000) {
        this.lastFailureLog = Date.now();
        const message = error instanceof Error ? error.message : '';
        const reason =
          ['MISCONF', 'NOPERM', 'READONLY', 'NOAUTH', 'OOM'].find((code) =>
            message.startsWith(code),
          ) ?? 'CONNECTION_OR_TIMEOUT';
        this.logger.error(
          `IDENTITY_UNAVAILABLE: Redis no pudo aplicar el límite de acceso (${reason}).`,
        );
      }
      throw new ServiceUnavailableException({
        code: 'IDENTITY_UNAVAILABLE',
        message:
          'El servicio de inicio de sesión no está disponible. Intenta de nuevo en unos momentos; si continúa, avisa a la administración.',
      });
    }
    const retryAfter = Math.max(
      account.count > (purpose === 'register' ? 3 : 10)
        ? account.retryAfter
        : 0,
      address.count > (purpose === 'register' ? 30 : 100)
        ? address.retryAfter
        : 0,
    );
    if (retryAfter > 0) {
      throw new RateLimitedException(
        {
          code: 'AUTH_RATE_LIMITED',
          message:
            'Demasiados intentos. Espera 15 minutos antes de intentar nuevamente.',
        },
        retryAfter,
      );
    }
  }
}
