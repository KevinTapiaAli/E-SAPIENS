import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
} from '@nestjs/common';
import type { Response } from 'express';
import {
  DATABASE_RETRY_AFTER_SECONDS,
  isDatabaseUnavailable,
} from '../../../infrastructure/database/database-errors';
import { makeProblem, sendProblem } from '../problem-details';
import { RetryAfterException } from '../rate-limited.exception';
import { normalizeRequestId } from '../request-context';

const parserProblems: Readonly<
  Record<string, { status: number; message: string } | undefined>
> = {
  'entity.parse.failed': {
    status: 400,
    message: 'La solicitud contiene un JSON inválido.',
  },
  'entity.too.large': {
    status: 413,
    message: 'La solicitud supera el tamaño permitido.',
  },
  'parameters.too.many': {
    status: 413,
    message: 'La solicitud supera el tamaño permitido.',
  },
  'encoding.unsupported': {
    status: 415,
    message: 'El formato de la solicitud no está permitido.',
  },
  'charset.unsupported': {
    status: 415,
    message: 'El formato de la solicitud no está permitido.',
  },
};

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const response = host.switchToHttp().getResponse<Response>();
    const requestId = normalizeRequestId(response.getHeader('X-Request-Id'));
    const parserType =
      exception && typeof exception === 'object' && 'type' in exception
        ? exception.type
        : undefined;
    const parser =
      typeof parserType === 'string' &&
      Object.hasOwn(parserProblems, parserType)
        ? parserProblems[parserType]
        : undefined;

    if (exception instanceof HttpException) {
      if (exception instanceof RetryAfterException)
        response.setHeader('Retry-After', String(exception.retryAfterSeconds));
      sendProblem(
        response,
        makeProblem(exception.getStatus(), requestId, exception.getResponse()),
      );
    } else if (isDatabaseUnavailable(exception)) {
      // Sin host, SQL ni mensaje del driver: solo un código estable y la espera.
      response.setHeader('Retry-After', String(DATABASE_RETRY_AFTER_SECONDS));
      sendProblem(
        response,
        makeProblem(503, requestId, {
          code: 'DATABASE_UNAVAILABLE',
          message:
            'La base de datos no está disponible en este momento. Intenta nuevamente en unos segundos.',
        }),
      );
    } else {
      sendProblem(
        response,
        makeProblem(parser?.status ?? 500, requestId, parser?.message),
      );
    }
  }
}
