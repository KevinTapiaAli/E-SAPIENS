import { Injectable, UnauthorizedException } from '@nestjs/common';
import type { SessionUser } from '@esapiens/contracts';
import {
  type AuthenticateOptions,
  IdentityService,
  requirePasswordCurrent,
} from '../../modules/identity/identity.service';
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

  async authenticate(
    token?: string,
    options?: AuthenticateOptions,
  ): Promise<SessionUser> {
    if (!isSessionToken(token)) throw new UnauthorizedException();
    // identity/me admite el cambio obligatorio; el gateway aplica la misma regla.
    const user = await this.client.request<SessionUser>(
      'identity',
      'identity/me',
      undefined,
      { cookie: `${this.security.cookieName}=${token}` },
    );
    return requirePasswordCurrent(user, options);
  }

  // This policy is synchronous and contains no infrastructure access.
  authorize = IdentityService.prototype.authorize;
}
