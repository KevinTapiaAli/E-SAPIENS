import { ConfigService } from '@nestjs/config';
import type { Request, Response } from 'express';
import { IdentitySecurityService } from './identity-security.service';
import { RedisService } from '../../infrastructure/redis/redis.service';

describe('Política de seguridad de identidad', () => {
  const redis = { consume: jest.fn() } as unknown as RedisService;
  const config = (url: string, environment = 'development') =>
    new ConfigService({
      APP_URL: url,
      NODE_ENV: environment,
      SWAGGER_ORIGIN: '',
    });
  const request = (origin?: string, site = 'same-origin') =>
    ({ headers: { origin, 'sec-fetch-site': site } }) as Request;

  it('permite solo el origen local explícito de Swagger y conserva la comprobación de sitio', () => {
    const security = new IdentitySecurityService(
      new ConfigService({
        APP_URL: 'http://localhost:3000',
        NODE_ENV: 'development',
        SWAGGER_ORIGIN: 'http://localhost:4000',
      }),
      redis,
    );
    expect(() =>
      security.checkOrigin(request('http://localhost:4000')),
    ).not.toThrow();
    expect(() =>
      security.checkOrigin(request('http://localhost:3000')),
    ).not.toThrow();
    for (const origin of [
      undefined,
      'null',
      'http://evil.example',
      'http://localhost:4001',
      'http://localhost:4000.evil.example',
    ]) {
      expect(() => security.checkOrigin(request(origin))).toThrow();
    }
    expect(() =>
      security.checkOrigin(request('http://localhost:4000', 'cross-site')),
    ).toThrow();
    expect(() =>
      security.checkOrigin(request('http://localhost:4000', 'same-site')),
    ).toThrow();
  });

  it('no habilita el origen de Swagger por defecto ni en producción', () => {
    const local = new IdentitySecurityService(
      config('http://localhost:3000'),
      redis,
    );
    expect(() => local.checkOrigin(request('http://localhost:4000'))).toThrow();
    const production = new IdentitySecurityService(
      new ConfigService({
        APP_URL: 'https://esapiens.example',
        NODE_ENV: 'production',
        SWAGGER_ORIGIN: 'https://localhost:4000',
      }),
      redis,
    );
    expect(production.swaggerOrigin).toBeUndefined();
    expect(() =>
      production.checkOrigin(request('https://localhost:4000')),
    ).toThrow();
    expect(() =>
      production.checkOrigin(request('https://esapiens.example')),
    ).not.toThrow();
  });

  it.each([
    'http://external.example',
    'http://localhost:4000/path',
    'http://user:password@localhost:4000',
    'http://localhost:4000/',
    'https://localhost:4000',
    'invalid',
  ])(
    'rechaza un origen de Swagger inválido sin incluir su valor en el error',
    (origin) => {
      expect(
        () =>
          new IdentitySecurityService(
            new ConfigService({
              APP_URL: 'http://localhost:3000',
              NODE_ENV: 'development',
              SWAGGER_ORIGIN: origin,
            }),
            redis,
          ),
      ).toThrow(/^SWAGGER_ORIGIN must be a local/);
    },
  );
  it('rechaza producción sin HTTPS y dominios externos HTTP', () => {
    expect(
      () =>
        new IdentitySecurityService(
          config('http://localhost:3000', 'production'),
          redis,
        ),
    ).toThrow();
    expect(
      () =>
        new IdentitySecurityService(config('http://esapiens.example'), redis),
    ).toThrow();
  });
  it('usa cookie host-only Secure en HTTPS y borra con los mismos atributos', () => {
    const security = new IdentitySecurityService(
      config('https://esapiens.example', 'production'),
      redis,
    );
    const cookie = jest.fn();
    const clearCookie = jest.fn();
    const response = { cookie, clearCookie } as unknown as Response;
    security.setCookie(response, 'token');
    security.clearCookie(response);
    expect(cookie).toHaveBeenCalledWith('__Host-esapiens_session', 'token', {
      httpOnly: true,
      secure: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 28800000,
    });
    expect(clearCookie).toHaveBeenCalledWith('__Host-esapiens_session', {
      httpOnly: true,
      secure: true,
      sameSite: 'lax',
      path: '/',
    });
  });
  describe('límite de intentos', () => {
    const limiter = (
      account: { count: number; retryAfter: number },
      address: { count: number; retryAfter: number },
    ) => {
      const consumeWindow = jest
        .fn()
        .mockResolvedValueOnce(account)
        .mockResolvedValueOnce(address);
      const security = new IdentitySecurityService(
        config('http://localhost:3000'),
        { consumeWindow } as unknown as RedisService,
      );
      return { security, consumeWindow };
    };
    const attempt = (
      security: IdentitySecurityService,
      purpose: 'login' | 'register' | 'password' = 'login',
    ) =>
      security.limit(
        { ip: '203.0.113.7' } as Request,
        purpose,
        'ana@example.test',
      );

    it('permite el décimo intento por cuenta y cuenta por cuenta e IP durante 900 s', async () => {
      const { security, consumeWindow } = limiter(
        { count: 10, retryAfter: 600 },
        { count: 100, retryAfter: 600 },
      );
      await expect(attempt(security)).resolves.toBeUndefined();
      expect(consumeWindow).toHaveBeenCalledWith(
        expect.stringMatching(/^identity:login:account:[a-f0-9]{64}$/),
        900,
      );
      expect(consumeWindow).toHaveBeenCalledWith(
        expect.stringMatching(/^identity:login:address:[a-f0-9]{64}$/),
        900,
      );
    });

    it('responde 429 con los segundos restantes de la cuenta bloqueada', async () => {
      const { security } = limiter(
        { count: 11, retryAfter: 512 },
        { count: 11, retryAfter: 899 },
      );
      await expect(attempt(security)).rejects.toMatchObject({
        status: 429,
        retryAfterSeconds: 512,
        response: { code: 'AUTH_RATE_LIMITED' },
      });
    });

    it('usa la espera mayor cuando cuenta e IP superan el límite', async () => {
      const { security } = limiter(
        { count: 12, retryAfter: 120 },
        { count: 101, retryAfter: 870 },
      );
      await expect(attempt(security)).rejects.toMatchObject({
        retryAfterSeconds: 870,
      });
    });

    it('aplica al cambio de contraseña el límite del login (10 cada 900 s)', async () => {
      const allowed = limiter(
        { count: 10, retryAfter: 600 },
        { count: 1, retryAfter: 900 },
      );
      await expect(attempt(allowed.security, 'password')).resolves.toBe(
        undefined,
      );
      expect(allowed.consumeWindow).toHaveBeenCalledWith(
        expect.stringMatching(/^identity:password:account:[a-f0-9]{64}$/),
        900,
      );
      const blocked = limiter(
        { count: 11, retryAfter: 432 },
        { count: 11, retryAfter: 900 },
      );
      await expect(attempt(blocked.security, 'password')).rejects.toMatchObject(
        { status: 429, retryAfterSeconds: 432 },
      );
    });

    it('aplica límites más estrictos al registro', async () => {
      const { security } = limiter(
        { count: 4, retryAfter: 300 },
        { count: 1, retryAfter: 900 },
      );
      await expect(attempt(security, 'register')).rejects.toMatchObject({
        status: 429,
        retryAfterSeconds: 300,
      });
    });
  });

  it('no permite login cuando Redis no puede aplicar los límites', async () => {
    const security = new IdentitySecurityService(
      config('http://localhost:3000'),
      {
        consumeWindow: () => Promise.reject(new Error('offline')),
      } as unknown as RedisService,
    );
    await expect(
      security.limit(
        { ip: '127.0.0.1' } as Request,
        'login',
        'test@example.test',
      ),
    ).rejects.toMatchObject({ status: 503 });
  });
});
