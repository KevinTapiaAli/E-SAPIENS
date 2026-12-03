import { randomBytes } from 'node:crypto';
import { ConfigService } from '@nestjs/config';
import { SessionJwtService } from '../src/modules/identity/session-jwt.service';

export const testJwtSecret = randomBytes(32).toString('hex');

export function testSessionJwt() {
  return new SessionJwtService(
    new ConfigService({
      SESSION_JWT_SECRET: testJwtSecret,
      APP_URL: 'http://localhost:3000',
    }),
  );
}
