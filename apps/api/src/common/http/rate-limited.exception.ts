import { HttpException, HttpStatus } from '@nestjs/common';

/** Error HTTP que indica al filtro global cuántos segundos enviar en Retry-After. */
export class RetryAfterException extends HttpException {
  readonly retryAfterSeconds: number;

  constructor(
    response: string | Record<string, unknown>,
    status: number,
    retryAfterSeconds: number,
  ) {
    super(response, status);
    this.retryAfterSeconds = Math.max(1, Math.ceil(retryAfterSeconds));
  }
}

/** 429 con Retry-After. */
export class RateLimitedException extends RetryAfterException {
  constructor(
    response: string | Record<string, unknown>,
    retryAfterSeconds: number,
  ) {
    super(response, HttpStatus.TOO_MANY_REQUESTS, retryAfterSeconds);
  }
}
