import { randomBytes, randomUUID } from 'node:crypto';
import { ConfigService } from '@nestjs/config';
import { decodeJwt, decodeProtectedHeader, SignJWT } from 'jose';
import {
  SESSION_LIFETIME_SECONDS,
  SessionJwtService,
} from './session-jwt.service';

const issuer = 'https://portal.example.test';
const key = randomBytes(32);
const userId = randomUUID();
const jwt = new SessionJwtService(
  new ConfigService({
    APP_URL: issuer,
    SESSION_JWT_SECRET: key.toString('hex'),
  }),
);

describe('JWT de sesión', () => {
  it('emite un JWT con tipo, audiencia, emisor y vencimiento, sin permisos en el cuerpo', async () => {
    const { token, sessionId, expiresAt } = await jwt.issue(userId);
    const payload = decodeJwt(token);
    expect(decodeProtectedHeader(token)).toEqual({
      alg: 'HS256',
      typ: 'esapiens-session+jwt',
    });
    expect(payload).toEqual({
      iss: issuer,
      aud: 'esapiens-portal',
      sub: userId,
      jti: sessionId,
      iat: expect.any(Number),
      exp: expiresAt.getTime() / 1000,
    });
    expect(payload.exp! - payload.iat!).toBe(SESSION_LIFETIME_SECONDS);
    await expect(jwt.verify(token)).resolves.toEqual({ userId, sessionId });
    expect((await jwt.issue(userId)).sessionId).not.toBe(sessionId);
  });

  it.each([undefined, 'd'.repeat(64), 'a.b.c', 'a.b.' + 'x'.repeat(1024)])(
    'rechaza formatos de cookie ajenos a la sesión (%p)',
    async (token) =>
      expect(jwt.verify(token)).rejects.toMatchObject({ status: 401 }),
  );

  it.each([
    { case: 'firma ajena', key: randomBytes(32) },
    { case: 'emisor ajeno', issuer: 'https://otro.example.test' },
    { case: 'audiencia ajena', audience: 'esapiens-interno' },
    { case: 'algoritmo ajeno', algorithm: 'HS384' },
    { case: 'tipo ajeno', type: 'JWT' },
    { case: 'vencimiento', expiresIn: -1 },
    { case: 'sujeto inválido', subject: 'no-uuid' },
    { case: 'sesión inválida', session: 'no-uuid' },
    { case: 'sesión ausente', session: '' },
  ])(
    'rechaza $case',
    async (example: {
      key?: Uint8Array;
      issuer?: string;
      audience?: string;
      algorithm?: string;
      type?: string;
      expiresIn?: number;
      subject?: string;
      session?: string;
    }) => {
      const now = Math.floor(Date.now() / 1000);
      const token = new SignJWT({})
        .setProtectedHeader({
          alg: example.algorithm ?? 'HS256',
          typ: example.type ?? 'esapiens-session+jwt',
        })
        .setIssuer(example.issuer ?? issuer)
        .setAudience(example.audience ?? 'esapiens-portal')
        .setSubject(example.subject ?? userId)
        .setIssuedAt(now - 10)
        .setExpirationTime(now + (example.expiresIn ?? 100));
      if (example.session !== '') token.setJti(example.session ?? randomUUID());
      await expect(
        jwt.verify(await token.sign(example.key ?? key)),
      ).rejects.toMatchObject({ status: 401 });
    },
  );

  it.each(['', 'clave-corta'])('exige una clave de 32 bytes', (secret) => {
    expect(
      () =>
        new SessionJwtService(
          new ConfigService({ APP_URL: issuer, SESSION_JWT_SECRET: secret }),
        ),
    ).toThrow('SESSION_JWT_SECRET debe contener 32 bytes en hexadecimal.');
  });
});
