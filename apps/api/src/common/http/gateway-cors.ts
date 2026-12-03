import type { INestApplication } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { IdentitySecurityService } from '../../modules/identity/identity-security.service';

export function configureGatewayCors(app: INestApplication): void {
  const policy = app.get(IdentitySecurityService);
  app.use((_request: Request, response: Response, next: NextFunction) => {
    response.vary('Origin');
    next();
  });
  app.enableCors({
    origin: (
      origin: string | undefined,
      done: (error: Error | null, allowed?: boolean) => void,
    ) => done(null, policy.acceptsOrigin(origin)),
    credentials: true,
    methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'X-Request-Id'],
    exposedHeaders: ['X-Request-Id', 'Retry-After', 'Content-Disposition'],
  });
}
