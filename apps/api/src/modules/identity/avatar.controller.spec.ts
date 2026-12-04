import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import type { DatabaseService } from '../../infrastructure/database/database.service';
import { AvatarController } from './avatar.controller';
import type { IdentityService } from './identity.service';
import type { IdentitySecurityService } from './identity-security.service';

const user = { id: 'student-1' };

/** JPEG mínimo: SOI, SOF0 con alto y ancho, SOS y EOI. */
function jpeg(
  options: {
    height?: number;
    width?: number;
    sof?: boolean;
    sofLength?: number;
    tail?: number[];
  } = {},
) {
  const { height = 256, width = 256, sof = true, sofLength = 11 } = options;
  const size = (value: number) => [value >> 8, value & 0xff];
  const frame = sof
    ? [
        0xff,
        0xc0,
        ...size(sofLength),
        8,
        ...size(height),
        ...size(width),
        1,
        1,
        0x11,
        0,
      ].slice(0, sofLength + 2)
    : [0xff, 0xe0, 0, 4, 0, 0];
  return Buffer.from([
    0xff,
    0xd8,
    ...frame,
    0xff,
    0xda,
    0,
    8,
    1,
    1,
    0,
    0,
    0x3f,
    0,
    0,
    ...(options.tail ?? []),
    0xff,
    0xd9,
  ]);
}
const dataUri = (bytes: Buffer) =>
  `data:image/jpeg;base64,${bytes.toString('base64')}`;

function setup(rows: unknown[] = []) {
  const db = { query: jest.fn().mockResolvedValue({ rows }) };
  const security = {
    checkOrigin: jest.fn(),
    token: jest.fn().mockReturnValue('cookie'),
  };
  const identity = { authenticate: jest.fn().mockResolvedValue(user) };
  const controller = new AvatarController(
    db as unknown as DatabaseService,
    identity as unknown as IdentityService,
    security as unknown as IdentitySecurityService,
  );
  return { db, security, identity, controller };
}
const req = {} as Request;

describe('AvatarController', () => {
  it('entrega solo la foto del usuario de la sesión con cabeceras restrictivas', async () => {
    const photo = jpeg();
    const { controller, db } = setup([{ contenido: photo }]);
    const response = { set: jest.fn().mockReturnThis(), send: jest.fn() };
    await controller.image(req, response as unknown as Response);
    expect(db.query.mock.calls[0][1]).toEqual([user.id]);
    expect(response.set).toHaveBeenCalledWith(
      expect.objectContaining({
        'Content-Type': 'image/jpeg',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'none'; sandbox",
      }),
    );
    expect(response.send).toHaveBeenCalledWith(photo);
  });

  it('responde 404 cuando el usuario aún no tiene foto', async () => {
    const { controller } = setup([]);
    await expect(controller.image(req, {} as Response)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('valida el origen antes de autenticar y no escribe si es ajeno', async () => {
    const { controller, security, identity, db } = setup();
    security.checkOrigin.mockImplementation(() => {
      throw new ForbiddenException();
    });
    await expect(
      controller.save({ data: dataUri(jpeg()) }, req),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(identity.authenticate).not.toHaveBeenCalled();
    expect(db.query).not.toHaveBeenCalled();
  });

  it('guarda un JPEG válido de 256 × 256 asociado al usuario de la sesión', async () => {
    const { controller, db } = setup();
    const photo = jpeg();
    await expect(
      controller.save({ data: dataUri(photo) }, req),
    ).resolves.toEqual({ message: 'Fotografía actualizada.' });
    expect(db.query.mock.calls[0][0]).toContain('INSERT INTO lms.fotos_perfil');
    expect(db.query.mock.calls[0][1]).toEqual([user.id, photo]);
  });

  it('null elimina solo la foto del usuario de la sesión', async () => {
    const { controller, db } = setup();
    await expect(controller.save({ data: null }, req)).resolves.toEqual({
      message: 'Fotografía eliminada.',
    });
    expect(db.query).toHaveBeenCalledWith(
      'DELETE FROM lms.fotos_perfil WHERE usuario_id=$1',
      [user.id],
    );
  });

  it.each([
    ['otro tipo MIME', `data:image/png;base64,${jpeg().toString('base64')}`],
    ['base64 inválido', 'data:image/jpeg;base64,***'],
    ['bytes PNG con prefijo JPEG', dataUri(Buffer.from('\x89PNG\r\n\x1a\n'))],
    ['más alto que 256 px', dataUri(jpeg({ height: 257 }))],
    ['más ancho que 256 px', dataUri(jpeg({ width: 300 }))],
    ['dimensiones cero', dataUri(jpeg({ height: 0 }))],
    ['sin marco de tamaño', dataUri(jpeg({ sof: false }))],
    ['un marco de tamaño truncado', dataUri(jpeg({ sofLength: 6 }))],
    ['un segmento que excede el archivo', dataUri(jpeg({ sofLength: 400 }))],
    [
      'más de 32 KiB',
      dataUri(jpeg({ tail: Array.from({ length: 33000 }, () => 0) })),
    ],
    [
      'bytes entre segmentos',
      dataUri(
        Buffer.concat([
          jpeg().subarray(0, 2),
          Buffer.from([0x00, 0x00]),
          jpeg().subarray(2),
        ]),
      ),
    ],
  ])('rechaza %s sin escribir en la base', async (_label, data) => {
    const { controller, db } = setup();
    const error = await controller.save({ data }, req).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(BadRequestException);
    expect((error as BadRequestException).getResponse()).toMatchObject({
      code: 'INVALID_AVATAR',
    });
    expect(db.query).not.toHaveBeenCalled();
  });
});
