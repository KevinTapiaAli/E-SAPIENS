import {
  ArgumentsHost,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { GlobalExceptionFilter } from './global-exception.filter';
import {
  RateLimitedException,
  RetryAfterException,
} from '../rate-limited.exception';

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

  describe('base de datos no disponible', () => {
    const pgError = (code: string, message: string) =>
      Object.assign(new Error(message), {
        code,
        query: 'SELECT secret FROM lms.usuarios',
      });

    it.each([
      [
        'conexión rechazada',
        pgError('ECONNREFUSED', 'connect ECONNREFUSED 10.0.0.5:5432'),
      ],
      [
        'base inexistente',
        pgError('3D000', 'database "esapiens_prod" does not exist'),
      ],
      [
        'servidor apagándose',
        pgError('57P01', 'terminating connection due to administrator command'),
      ],
      [
        'timeout del pool',
        new Error('timeout exceeded when trying to connect'),
      ],
    ])('%s → 503 DATABASE_UNAVAILABLE con Retry-After: 30', (_label, error) => {
      const { res, headers, host } = capture();
      new GlobalExceptionFilter().catch(error, host);
      expect(res.statusCode).toBe(503);
      expect(res.contentType).toBe('application/problem+json');
      expect(headers.get('Retry-After')).toBe('30');
      expect(res.body).toMatchObject({
        status: 503,
        code: 'DATABASE_UNAVAILABLE',
        detail:
          'La base de datos no está disponible en este momento. Intenta nuevamente en unos segundos.',
      });
      expect(JSON.stringify(res.body)).not.toMatch(
        /10\.0\.0\.5|5432|esapiens_prod|SELECT|ECONNREFUSED|administrator/,
      );
    });

    it.each([
      [
        'restricción única',
        pgError('23505', 'duplicate key value violates unique constraint'),
      ],
      ['sintaxis', pgError('42601', 'syntax error at or near "SELEC"')],
      [
        'statement_timeout',
        pgError('57014', 'canceling statement due to statement timeout'),
      ],
    ])(
      'un error normal de consulta (%s) sigue siendo 500 sin Retry-After',
      (_label, error) => {
        const { res, headers, host } = capture();
        new GlobalExceptionFilter().catch(error, host);
        expect(res.statusCode).toBe(500);
        expect(res.body).toMatchObject({ code: 'INTERNAL_SERVER_ERROR' });
        expect(headers.has('Retry-After')).toBe(false);
        expect(JSON.stringify(res.body)).not.toMatch(/SELECT|duplicate|syntax/);
      },
    );

    it('no altera los 409 de restricciones ya traducidos ni otros RetryAfterException', () => {
      const conflict = capture();
      new GlobalExceptionFilter().catch(
        new ConflictException({ code: 'EMAIL_EXISTS', message: 'Ya existe.' }),
        conflict.host,
      );
      expect(conflict.res.statusCode).toBe(409);
      expect(conflict.res.body).toMatchObject({ code: 'EMAIL_EXISTS' });
      expect(conflict.headers.has('Retry-After')).toBe(false);
      const upstream = capture();
      new GlobalExceptionFilter().catch(
        new RetryAfterException(
          { code: 'DATABASE_UNAVAILABLE', message: 'Sin base.' },
          503,
          30,
        ),
        upstream.host,
      );
      expect(upstream.res.statusCode).toBe(503);
      expect(upstream.headers.get('Retry-After')).toBe('30');
      expect(upstream.res.body).toMatchObject({ code: 'DATABASE_UNAVAILABLE' });
    });
  });
});
