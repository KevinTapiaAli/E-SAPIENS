import { randomUUID } from 'node:crypto';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { jwtVerify, SignJWT, type JWTPayload } from 'jose';

export const SESSION_LIFETIME_SECONDS = 8 * 60 * 60;
const audience = 'esapiens-portal';
const tokenType = 'esapiens-session+jwt';
const algorithm = 'HS256';
const uuid = /^[a-f\d]{8}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{12}$/i;

export function isSessionToken(value?: string): value is string {
  return (
    typeof value === 'string' &&
    value.length <= 1024 &&
    /^[\w-]+\.[\w-]+\.[\w-]+$/.test(value)
  );
}

@Injectable()
export class SessionJwtService {
  private readonly secret: Uint8Array;
  private readonly issuer: string;

  constructor(config: ConfigService) {
    const secret = config.get<string>('SESSION_JWT_SECRET');
    if (!secret || !/^[a-f\d]{64}$/i.test(secret)) {
      throw new Error(
        'SESSION_JWT_SECRET debe contener 32 bytes en hexadecimal.',
      );
    }
    this.secret = Buffer.from(secret, 'hex');
    this.issuer = new URL(config.getOrThrow<string>('APP_URL')).origin;
  }

  async issue(userId: string) {
    const sessionId = randomUUID();
    const issuedAt = Math.floor(Date.now() / 1000);
    const expiresAt = issuedAt + SESSION_LIFETIME_SECONDS;
    const token = await new SignJWT({})
      .setProtectedHeader({ alg: algorithm, typ: tokenType })
      .setIssuer(this.issuer)
      .setAudience(audience)
      .setSubject(userId)
      .setJti(sessionId)
      .setIssuedAt(issuedAt)
      .setExpirationTime(expiresAt)
      .sign(this.secret);
    return { token, sessionId, expiresAt: new Date(expiresAt * 1000) };
  }

  async verify(token?: string) {
    if (!isSessionToken(token)) throw new UnauthorizedException();
    let payload: JWTPayload;
    try {
      ({ payload } = await jwtVerify(token, this.secret, {
        algorithms: [algorithm],
        typ: tokenType,
        issuer: this.issuer,
        audience,
        requiredClaims: ['exp', 'iat', 'sub', 'jti'],
        maxTokenAge: SESSION_LIFETIME_SECONDS,
      }));
    } catch {
      throw new UnauthorizedException();
    }
    const { sub, jti } = payload;
    if (
      typeof sub !== 'string' ||
      typeof jti !== 'string' ||
      !uuid.test(sub) ||
      !uuid.test(jti)
    )
      throw new UnauthorizedException();
    return { userId: sub, sessionId: jti };
  }
}
