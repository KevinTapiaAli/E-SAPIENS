import { HttpException, HttpStatus } from '@nestjs/common';

/** 429 que indica al filtro global cuántos segundos enviar en Retry-After. */
export class RateLimitedException extends HttpException {
  readonly retryAfterSeconds: number;

  constructor(
    response: string | Record<string, unknown>,
    retryAfterSeconds: number,
  ) {
    super(response, HttpStatus.TOO_MANY_REQUESTS);
    this.retryAfterSeconds = Math.max(1, Math.ceil(retryAfterSeconds));
  }
}
