import type { SchemaObject } from '@nestjs/swagger';

const courseSchema: SchemaObject = {
  type: 'object',
  required: [
    'id',
    'slug',
    'title',
    'description',
    'category',
    'level',
    'language',
    'durationHours',
  ],
  properties: {
    id: {
      type: 'string',
      format: 'uuid',
      example: 'e5a00000-0000-4000-8000-000000000101',
    },
    slug: { type: 'string', example: 'demo-ciencias-naturales' },
    title: { type: 'string', example: 'Ciencias naturales — ejemplo' },
    description: {
      type: 'string',
      example: 'Introducción al estudio de los seres vivos.',
    },
    category: { type: 'string', example: 'Ciencias' },
    level: { type: 'string', example: 'inicial' },
    language: { type: 'string', example: 'es' },
    durationHours: { type: 'number', example: 12 },
    offers: {
      type: 'array',
      description:
        'Planes activos con módulos publicados. Vacío cuando no hay oferta disponible.',
      items: {
        type: 'object',
        required: ['id', 'name', 'price', 'currency', 'days'],
        properties: {
          id: { type: 'string', format: 'uuid' },
          name: { type: 'string' },
          price: { type: 'string', example: '120.00' },
          currency: { type: 'string', enum: ['BOB', 'USD'] },
          days: { type: 'integer' },
        },
      },
    },
  },
};

export const coursePageSchema: SchemaObject = {
  type: 'object',
  required: ['items', 'nextCursor'],
  properties: {
    items: { type: 'array', items: courseSchema },
    nextCursor: { type: 'string', format: 'uuid', nullable: true },
  },
};

export const courseDetailSchema: SchemaObject = {
  ...courseSchema,
  required: [...(courseSchema.required ?? []), 'objectives', 'modules'],
  properties: {
    ...courseSchema.properties,
    objectives: { type: 'string' },
    modules: {
      type: 'array',
      items: {
        type: 'object',
        required: ['id', 'title', 'lessons'],
        properties: {
          id: { type: 'string', format: 'uuid' },
          title: { type: 'string' },
          lessons: {
            type: 'array',
            items: {
              type: 'object',
              required: ['id', 'title', 'type', 'durationMinutes'],
              properties: {
                id: { type: 'string', format: 'uuid' },
                title: { type: 'string' },
                type: { type: 'string' },
                durationMinutes: { type: 'integer' },
              },
            },
          },
        },
      },
    },
  },
};
