import {
  HttpException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { readUpstreamProblem } from '../../common/http/problem-details';
import { RetryAfterException } from '../../common/http/rate-limited.exception';
import {
  currentRequestId,
  normalizeRequestId,
} from '../../common/http/request-context';

export const servicePorts = {
  content: 4001,
  analytics: 4002,
  identity: 4003,
  academic: 4004,
  payments: 4005,
} as const;
export type ServiceName = keyof typeof servicePorts;

@Injectable()
export class ServiceClient {
  constructor(private readonly config: ConfigService) {}

  async request<T>(
    service: ServiceName,
    path: string,
    body?: unknown,
    headers: Record<string, string> = {},
  ): Promise<T> {
    const response = await this.forward(
      service,
      path,
      body === undefined ? 'GET' : 'POST',
      body,
      headers,
    );
    if (response.status === 204) return undefined as T;
    if (!response.ok) {
      const id =
        currentRequestId() ??
        normalizeRequestId(response.headers.get('x-request-id'));
      const problem = await readUpstreamProblem(response, id);
      // Conserva Retry-After del servicio (429 o 503 DATABASE_UNAVAILABLE).
      const retryAfter = Number(response.headers.get('retry-after'));
      if (Number.isFinite(retryAfter) && retryAfter > 0)
        throw new RetryAfterException(
          problem as unknown as Record<string, unknown>,
          response.status,
          retryAfter,
        );
      throw new HttpException(problem, response.status);
    }
    try {
      return (await response.json()) as T;
    } catch {
      throw this.unavailable(service);
    }
  }

  private unavailable(service: ServiceName) {
    return new ServiceUnavailableException({
      code: `${service.toUpperCase()}_SERVICE_UNAVAILABLE`,
      message: `El servicio ${service} no está disponible.`,
    });
  }

  async forward(
    service: ServiceName,
    path: string,
    method: string,
    body?: unknown,
    headers: Record<string, string> = {},
  ): Promise<Response> {
    const name = service.toUpperCase();
    const base =
      this.config.get<string>(`${name}_SERVICE_URL`) ??
      `http://127.0.0.1:${servicePorts[service]}`;
    const token = this.config.get<string>('INTERNAL_SERVICE_TOKEN');
    if (!token || token.length < 32)
      throw new ServiceUnavailableException({
        code: 'SERVICE_CONFIGURATION_REQUIRED',
        message: 'Falta configurar la comunicación interna.',
      });
    try {
      const url = new URL(base);
      if (
        !['http:', 'https:'].includes(url.protocol) ||
        url.username ||
        url.password ||
        url.pathname !== '/' ||
        url.search ||
        url.hash
      )
        throw new Error('Invalid service URL');
      const composeDestination =
        this.config.get<string>('APP_ENV') === 'compose-demo' &&
        this.config.get<string>('NODE_ENV') === 'development' &&
        url.hostname === service &&
        url.port === String(servicePorts[service]);
      if (
        url.protocol === 'http:' &&
        !composeDestination &&
        !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
      ) {
        throw new Error('Remote services require HTTPS');
      }
      const target = new URL(`/api/v1/${path}`, url);
      if (
        target.origin !== url.origin ||
        !target.pathname.startsWith('/api/v1/')
      )
        throw new Error('Invalid service path');
      return await fetch(target, {
        method,
        headers: {
          ...headers,
          'x-request-id':
            currentRequestId() ?? normalizeRequestId(headers['x-request-id']),
          'content-type': 'application/json',
          'x-internal-service-token': token,
        },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(8000),
        redirect: 'error',
        cache: 'no-store',
      });
    } catch (error) {
      if (error instanceof HttpException) throw error;
      throw this.unavailable(service);
    }
  }
}
