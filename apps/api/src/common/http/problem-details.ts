import { STATUS_CODES } from 'node:http';
import type { ProblemDetails, ProblemFieldError } from '@esapiens/contracts';
import type { Response as ExpressResponse } from 'express';

export const PROBLEM_JSON = 'application/problem+json';

/** Dependencias que informa GET /health/ready, también en su 503. */
export const READINESS_DEPENDENCIES = [
  'content',
  'analytics',
  'identity',
  'academic',
  'payments',
  'redis',
] as const;

const codes: Partial<Record<number, string>> = {
  400: 'BAD_REQUEST',
  401: 'UNAUTHORIZED',
  403: 'FORBIDDEN',
  404: 'NOT_FOUND',
  409: 'CONFLICT',
  413: 'PAYLOAD_TOO_LARGE',
  415: 'UNSUPPORTED_MEDIA_TYPE',
  422: 'UNPROCESSABLE_ENTITY',
  429: 'TOO_MANY_REQUESTS',
  500: 'INTERNAL_SERVER_ERROR',
  503: 'SERVICE_UNAVAILABLE',
};

function record(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

function fieldErrors(value: unknown): ProblemFieldError[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry: unknown) => {
    if (typeof entry === 'string') return [{ field: '', message: entry }];
    const field = record(entry);
    return typeof field?.field === 'string' && typeof field.message === 'string'
      ? [{ field: field.field, message: field.message }]
      : [];
  });
}

export function makeProblem(
  status: number,
  requestId: string,
  value?: unknown,
): ProblemDetails {
  const content = record(value);
  const body = record(content?.error) ?? content;
  const publicError = status < 500 || status === 503;
  const errors = publicError
    ? fieldErrors(
        body?.errors ?? record(body?.details)?.messages ?? body?.message,
      )
    : [];
  const message = body?.detail ?? body?.message ?? value;
  const title = STATUS_CODES[status] ?? 'HTTP Error';
  let detail = title;
  if (status >= 500) {
    detail =
      status === 503
        ? 'El servicio no está disponible. Intenta nuevamente en unos momentos.'
        : 'Ocurrió un error interno.';
  }
  if (publicError && typeof message === 'string' && message.length)
    detail = message;
  if (errors.length && typeof message !== 'string')
    detail = 'Revisa los campos de la solicitud.';

  const problem: ProblemDetails = {
    type: 'about:blank',
    title,
    status,
    detail,
    instance: `urn:esapiens:request:${encodeURIComponent(requestId)}`,
    code:
      publicError && typeof body?.code === 'string'
        ? body.code
        : errors.length
          ? 'VALIDATION_ERROR'
          : (codes[status] ?? 'HTTP_ERROR'),
    requestId,
  };
  if (errors.length) problem.errors = errors;
  if (status === 503) {
    const dependencies = record(
      body?.dependencies ?? record(body?.details)?.dependencies,
    );
    if (dependencies) {
      problem.dependencies = {};
      for (const name of READINESS_DEPENDENCIES) {
        const state = record(dependencies[name])?.status;
        if (state === 'up' || state === 'down')
          problem.dependencies[name] = { status: state };
      }
    }
  }
  return problem;
}

export async function readUpstreamProblem(
  response: Response,
  requestId: string,
) {
  const body: unknown = await response.json().catch(() => undefined);
  return makeProblem(response.status, requestId, body);
}

export function sendProblem(
  response: ExpressResponse,
  problem: ProblemDetails,
) {
  response.setHeader('Cache-Control', 'no-store');
  response.setHeader('X-Request-Id', problem.requestId);
  response.status(problem.status).type(PROBLEM_JSON).json(problem);
}
