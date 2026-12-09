import type { SchemaObject } from '@nestjs/swagger';

const summaryProperties: Record<string, SchemaObject> = {
  id: { type: 'string', format: 'uuid' },
  title: { type: 'string', example: 'Contabilidad básica — ejemplo' },
  type: { type: 'string', enum: ['libro', 'articulo', 'guia', 'video'] },
  published: {
    type: 'boolean',
    description: 'false = oculta (no se borra ni se quita de los guardados).',
  },
  publicSheet: {
    type: 'boolean',
    description:
      'Ficha pública. Con false no aparece en la biblioteca aunque esté publicada.',
  },
  year: { type: 'integer', nullable: true },
  authors: {
    type: 'array',
    items: { type: 'string' },
    example: ['Autor de ejemplo'],
  },
  moduleCount: { type: 'integer', description: 'Módulos que la citan' },
  updatedAt: { type: 'string', format: 'date-time' },
};
const summaryRequired = Object.keys(summaryProperties);

export const managedLibraryPageSchema: SchemaObject = {
  type: 'object',
  required: ['items', 'nextCursor'],
  properties: {
    items: {
      type: 'array',
      items: {
        type: 'object',
        required: summaryRequired,
        properties: summaryProperties,
      },
    },
    nextCursor: { type: 'string', format: 'uuid', nullable: true },
  },
};

export const managedLibraryItemSchema: SchemaObject = {
  type: 'object',
  required: [
    ...summaryRequired,
    'description',
    'publisher',
    'isbn',
    'chapters',
    'modules',
  ],
  properties: {
    ...summaryProperties,
    description: { type: 'string' },
    publisher: { type: 'string', nullable: true },
    isbn: { type: 'string', nullable: true },
    chapters: {
      type: 'array',
      description: 'Capítulos en orden',
      items: {
        type: 'object',
        required: ['title', 'pageStart', 'pageEnd'],
        properties: {
          title: { type: 'string' },
          pageStart: { type: 'integer', nullable: true },
          pageEnd: { type: 'integer', nullable: true },
        },
      },
    },
    modules: {
      type: 'array',
      description: 'Bibliografía: módulos que citan la ficha',
      items: {
        type: 'object',
        required: [
          'moduleId',
          'moduleTitle',
          'moduleOrder',
          'courseId',
          'courseTitle',
          'citation',
          'required',
        ],
        properties: {
          moduleId: { type: 'string', format: 'uuid' },
          moduleTitle: { type: 'string' },
          moduleOrder: { type: 'integer' },
          courseId: { type: 'string', format: 'uuid' },
          courseTitle: { type: 'string' },
          citation: { type: 'string' },
          required: { type: 'boolean' },
        },
      },
    },
  },
};

export const libraryModuleOptionsSchema: SchemaObject = {
  type: 'array',
  items: {
    type: 'object',
    required: ['courseId', 'courseTitle', 'courseStatus', 'modules'],
    properties: {
      courseId: { type: 'string', format: 'uuid' },
      courseTitle: { type: 'string' },
      courseStatus: {
        type: 'string',
        enum: ['borrador', 'revision', 'publicado', 'archivado'],
      },
      modules: {
        type: 'array',
        items: {
          type: 'object',
          required: ['id', 'title', 'order'],
          properties: {
            id: { type: 'string', format: 'uuid' },
            title: { type: 'string' },
            order: { type: 'integer' },
          },
        },
      },
    },
  },
};

export const libraryMessageSchema = (extra: Record<string, SchemaObject>) =>
  ({
    type: 'object',
    required: ['message', ...Object.keys(extra)],
    properties: { message: { type: 'string' }, ...extra },
  }) satisfies SchemaObject;
