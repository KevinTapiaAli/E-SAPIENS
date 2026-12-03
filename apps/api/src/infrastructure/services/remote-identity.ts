import { Injectable, UnauthorizedException } from '@nestjs/common';
import type { SessionUser } from '@esapiens/contracts';
import { IdentityService } from '../../modules/identity/identity.service';
import { IdentitySecurityService } from '../../modules/identity/identity-security.service';
import { ServiceClient } from './service-client';
import { isSessionToken } from '../../modules/identity/session-jwt.service';

/** Gateway has no SQL pool and never creates or changes sessions. */
@Injectable()
export class RemoteIdentityService {
  constructor(
    private readonly client: ServiceClient,
    private readonly security: IdentitySecurityService,
  ) {}

  authenticate(token?: string): Promise<SessionUser> {
    if (!isSessionToken(token)) throw new UnauthorizedException();
    return this.client.request('identity', 'identity/me', undefined, {
      cookie: `${this.security.cookieName}=${token}`,
    });
  }

  // This policy is synchronous and contains no infrastructure access.
  authorize = IdentityService.prototype.authorize;
}
