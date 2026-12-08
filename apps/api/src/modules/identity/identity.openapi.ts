import type { SchemaObject } from '@nestjs/swagger';
import type { SessionUser } from '@esapiens/contracts';

const example: SessionUser = {
  id: '10000000-0000-4000-8000-000000000001',
  email: 'estudiante@example.test',
  firstName: 'Ana',
  lastName: 'Ejemplo',
  timeZone: 'America/La_Paz',
  roles: ['estudiante'],
  permissions: ['classroom.study'],
  mustChangePassword: false,
};

export const sessionUserSchema: SchemaObject = {
  type: 'object',
  description:
    'Identidad de una cuenta aprobada. Ejemplo ficticio, sin credenciales ni token de sesión.',
  required: [
    'id',
    'email',
    'firstName',
    'lastName',
    'timeZone',
    'roles',
    'permissions',
    'mustChangePassword',
  ],
  properties: {
    id: { type: 'string', format: 'uuid' },
    email: { type: 'string', format: 'email' },
    firstName: { type: 'string' },
    lastName: { type: 'string' },
    timeZone: { type: 'string' },
    roles: { type: 'array', items: { type: 'string' } },
    permissions: { type: 'array', items: { type: 'string' } },
    mustChangePassword: {
      type: 'boolean',
      description:
        'true tras un restablecimiento: solo se permite cambiar la contraseña o cerrar sesión.',
    },
  },
  example,
};

export const temporaryPasswordSchema: SchemaObject = {
  type: 'object',
  required: ['temporaryPassword'],
  properties: {
    temporaryPassword: {
      type: 'string',
      minLength: 16,
      maxLength: 20,
      description:
        'Se muestra una sola vez. Alfabeto sin caracteres ambiguos (sin 0/O, 1/l/I). Entrégala por un canal seguro.',
    },
  },
  example: { temporaryPassword: 'EjemploFicticio234' },
};

export const retryAfterHeader = {
  'Retry-After': {
    description: 'Segundos que faltan para volver a intentarlo.',
    schema: { type: 'integer' as const, minimum: 1 },
  },
};
