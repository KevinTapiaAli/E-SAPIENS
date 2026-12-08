import { ConfigService } from '@nestjs/config';
import { HttpException, ServiceUnavailableException } from '@nestjs/common';
import { ServiceClient } from './service-client';
import { RetryAfterException } from '../../common/http/rate-limited.exception';

describe('ServiceClient transport (no network)', () => {
  const token = 'a'.repeat(64);
  const client = new ServiceClient(
    new ConfigService({ INTERNAL_SERVICE_TOKEN: token }),
  );
  afterEach(() => jest.restoreAllMocks());

  it('forwards the internal credential and does not follow redirects', async () => {
    const fetchMock = jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response('{"items":[]}'));
    await expect(client.request('content', 'courses?limit=3')).resolves.toEqual(
      { items: [] },
    );
    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBeInstanceOf(URL);
    expect((url as URL).href).toBe(
      'http://127.0.0.1:4001/api/v1/courses?limit=3',
    );
    expect(options).toMatchObject({
      method: 'GET',
      redirect: 'error',
      headers: { 'x-internal-service-token': token },
    });
    expect(options?.signal).toBeInstanceOf(AbortSignal);
  });

  it('preserves public not-found errors', async () => {
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          error: { code: 'COURSE_NOT_FOUND', message: 'Missing' },
        }),
        { status: 404 },
      ),
    );
    try {
      await client.request('content', 'courses/missing');
      throw new Error('Expected failure');
    } catch (error) {
      expect(error).toBeInstanceOf(HttpException);
      expect((error as HttpException).getStatus()).toBe(404);
      expect((error as HttpException).getResponse()).toMatchObject({
        code: 'COURSE_NOT_FOUND',
      });
    }
  });

  it('propaga el 503 DATABASE_UNAVAILABLE de un servicio con su Retry-After', async () => {
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          type: 'about:blank',
          status: 503,
          code: 'DATABASE_UNAVAILABLE',
          detail: 'La base de datos no está disponible.',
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
    const error = await client
      .request('content', 'courses?limit=3')
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(RetryAfterException);
    expect((error as RetryAfterException).getStatus()).toBe(503);
    expect((error as RetryAfterException).retryAfterSeconds).toBe(30);
    expect((error as RetryAfterException).getResponse()).toMatchObject({
      code: 'DATABASE_UNAVAILABLE',
    });
  });

  it('returns 503 without retrying a failed write or leaking upstream details', async () => {
    const fetchMock = jest
      .spyOn(globalThis, 'fetch')
      .mockRejectedValue(new Error('private host details'));
    await expect(
      client.request('analytics', 'analytics/visit', { path: '/' }),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('requires credentials before sending any request', async () => {
    const fetchMock = jest.spyOn(globalThis, 'fetch');
    await expect(
      new ServiceClient(new ConfigService()).request('content', 'courses'),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rejects remote cleartext HTTP before sending the secret', async () => {
    const fetchMock = jest.spyOn(globalThis, 'fetch');
    const unsafe = new ServiceClient(
      new ConfigService({
        INTERNAL_SERVICE_TOKEN: token,
        CONTENT_SERVICE_URL: 'http://example.com',
      }),
    );
    await expect(unsafe.request('content', 'courses')).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('connects over HTTP to the exact Compose service and port in demo mode', async () => {
    const fetchMock = jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response('{}'));
    const compose = new ServiceClient(
      new ConfigService({
        APP_ENV: 'compose-demo',
        NODE_ENV: 'development',
        CONTENT_SERVICE_URL: 'http://content:4001',
        INTERNAL_SERVICE_TOKEN: token,
      }),
    );
    await compose.request('content', 'courses');
    expect(fetchMock.mock.calls[0][0]).toEqual(
      new URL('http://content:4001/api/v1/courses'),
    );
  });

  it.each([
    ['http://content:4002', 'development'],
    ['http://academic:4001', 'development'],
    ['http://content:4001', 'production'],
  ])('does not forward the Compose token to %s in %s', async (url, nodeEnv) => {
    const fetchMock = jest.spyOn(globalThis, 'fetch');
    const compose = new ServiceClient(
      new ConfigService({
        APP_ENV: 'compose-demo',
        NODE_ENV: nodeEnv,
        CONTENT_SERVICE_URL: url,
        INTERNAL_SERVICE_TOKEN: token,
      }),
    );
    await expect(compose.request('content', 'courses')).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([401, 403])('preserves identity rejection %i', async (status) => {
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          error: { code: 'UNAUTHORIZED', message: 'Denied' },
        }),
        { status },
      ),
    );
    await expect(
      client.request('identity', 'identity/me'),
    ).rejects.toMatchObject({ status });
  });

  it('does not allow caller headers to replace the internal key', async () => {
    const mock = jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response('{}'));
    await client.forward('academic', 'academic/courses', 'GET', undefined, {
      'x-internal-service-token': 'forged',
    });
    expect(mock.mock.calls[0][1]?.headers).toMatchObject({
      'x-internal-service-token': token,
    });
  });
});
