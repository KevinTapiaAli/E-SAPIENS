import { ArgumentsHost, BadRequestException } from '@nestjs/common';
import { GlobalExceptionFilter } from './global-exception.filter';
import { RateLimitedException } from '../rate-limited.exception';

describe('GlobalExceptionFilter', () => {
  const capture = () => {
    const headers = new Map<string, string>([['X-Request-Id', 'req-001']]);
    const res = {
      body: undefined as unknown,
      statusCode: 0,
      contentType: '',
      getHeader: (name: string) => headers.get(name),
      setHeader: (name: string, value: string) => headers.set(name, value),
      status(code: number) {
        this.statusCode = code;
        return this;
      },
      type(value: string) {
        this.contentType = value;
        return this;
      },
      json(body: unknown) {
        this.body = body;
        return this;
      },
    };
    const host = {
      switchToHttp: () => ({ getResponse: () => res }),
    } as unknown as ArgumentsHost;
    return { res, headers, host };
  };

  it('envía Retry-After con los segundos restantes en un 429', () => {
    const { res, headers, host } = capture();
    new GlobalExceptionFilter().catch(
      new RateLimitedException(
        { code: 'AUTH_RATE_LIMITED', message: 'Demasiados intentos.' },
        512,
      ),
      host,
    );
    expect(res.statusCode).toBe(429);
    expect(headers.get('Retry-After')).toBe('512');
    expect(res.contentType).toBe('application/problem+json');
    expect(res.body).toMatchObject({
      status: 429,
      code: 'AUTH_RATE_LIMITED',
      detail: 'Demasiados intentos.',
    });
  });

  it('redondea hacia arriba y nunca anuncia menos de un segundo', () => {
    for (const [seconds, expected] of [
      [0.2, '1'],
      [0, '1'],
      [59.1, '60'],
    ] as const) {
      const { headers, host } = capture();
      new GlobalExceptionFilter().catch(
        new RateLimitedException('Espera.', seconds),
        host,
      );
      expect(headers.get('Retry-After')).toBe(expected);
    }
  });

  it('no añade Retry-After a otros errores HTTP', () => {
    const { res, headers, host } = capture();
    new GlobalExceptionFilter().catch(
      new BadRequestException('Revisa los campos.'),
      host,
    );
    expect(res.statusCode).toBe(400);
    expect(headers.has('Retry-After')).toBe(false);
  });

  it('oculta detalles internos de errores desconocidos', () => {
    const { res, host } = capture();
    new GlobalExceptionFilter().catch(
      new Error('connect ECONNREFUSED 10.0.0.5:5432'),
      host,
    );
    expect(res.statusCode).toBe(500);
    expect(JSON.stringify(res.body)).not.toContain('ECONNREFUSED');
  });
});
