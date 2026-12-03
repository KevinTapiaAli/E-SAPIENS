import { AsyncLocalStorage } from 'node:async_hooks';
import { randomUUID } from 'node:crypto';
import type { RequestHandler } from 'express';

const requestContext = new AsyncLocalStorage<string>();

export function normalizeRequestId(value: unknown): string {
  return typeof value === 'string' &&
    /^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,127}$/.test(value)
    ? value
    : randomUUID();
}

export const correlateRequest: RequestHandler = (request, response, next) => {
  const id = normalizeRequestId(request.headers['x-request-id']);
  response.setHeader('X-Request-Id', id);
  requestContext.run(id, next);
};

export function currentRequestId(): string | undefined {
  return requestContext.getStore();
}
