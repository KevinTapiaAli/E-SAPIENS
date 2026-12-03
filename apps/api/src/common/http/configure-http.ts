import {
  BadRequestException,
  INestApplication,
  ValidationPipe,
} from '@nestjs/common';
import type { ProblemFieldError } from '@esapiens/contracts';
import type { ValidationError } from 'class-validator';
import helmet from 'helmet';
import { json } from 'express';
import { correlateRequest } from './request-context';

function fieldErrors(
  errors: ValidationError[],
  prefix = '',
): ProblemFieldError[] {
  return errors.flatMap((error) => {
    const field = error.property ? `${prefix}${error.property}` : prefix;
    return [
      ...Object.values(error.constraints ?? {}).map((message) => ({
        field,
        message,
      })),
      ...fieldErrors(error.children ?? [], `${field}.`),
    ];
  });
}

/** Compartida por el servidor y los tests E2E para validar del mismo modo. */
export function configureHttp(app: INestApplication): void {
  app.use(correlateRequest);
  app.use(helmet());
  // Only receipt routes accept larger JSON; keep default limits elsewhere.
  app.use('/api/v1/payments/orders', json({ limit: '1500kb' }));
  // Register the default parser explicitly: Nest detects the scoped parser by name.
  app.use(json());
  app.setGlobalPrefix('api/v1');
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      forbidUnknownValues: true,
      validationError: { target: false, value: false },
      transform: true,
      exceptionFactory: (errors: ValidationError[]) =>
        new BadRequestException({
          code: 'VALIDATION_ERROR',
          message: 'Revisa los campos de la solicitud.',
          errors: fieldErrors(errors),
        }),
    }),
  );
}
