import type { OpenAPIObject } from '@nestjs/swagger';
import { makeProblem, PROBLEM_JSON } from './problem-details';

export function documentProblems(document: OpenAPIObject) {
  const components = (document.components ??= {});
  const schemas = (components.schemas ??= {});
  schemas.ProblemDetails = {
    type: 'object',
    required: [
      'type',
      'title',
      'status',
      'detail',
      'instance',
      'code',
      'requestId',
    ],
    properties: {
      type: { type: 'string', example: 'about:blank' },
      title: { type: 'string' },
      status: { type: 'integer' },
      detail: { type: 'string' },
      instance: { type: 'string', description: 'URI de esta incidencia.' },
      code: { type: 'string', description: 'Código de error de E-SAPIENS.' },
      requestId: { type: 'string', description: 'Coincide con X-Request-Id.' },
      errors: {
        type: 'array',
        description:
          'Errores de DTO. field usa notación de punto para campos anidados.',
        items: {
          type: 'object',
          required: ['field', 'message'],
          properties: {
            field: { type: 'string' },
            message: { type: 'string' },
          },
        },
      },
      dependencies: {
        type: 'object',
        description: 'Estados públicos del endpoint de disponibilidad.',
        additionalProperties: {
          type: 'object',
          required: ['status'],
          properties: { status: { type: 'string', enum: ['up', 'down'] } },
        },
      },
    },
  };

  for (const path of Object.values(document.paths)) {
    for (const method of ['get', 'post', 'put', 'patch', 'delete'] as const) {
      const operation = path[method];
      if (!operation) continue;
      operation.responses['500'] ??= { description: 'Error inesperado.' };
      for (const [key, response] of Object.entries(operation.responses)) {
        if (!response || !/^[45]\d\d$/.test(key) || '$ref' in response)
          continue;
        const status = Number(key);
        const example = makeProblem(
          status,
          'demo-request-001',
          status === 400
            ? {
                code: 'VALIDATION_ERROR',
                message: 'Revisa los campos de la solicitud.',
                errors: [
                  { field: 'limit', message: 'El límite debe ser un entero.' },
                ],
              }
            : status < 500
              ? response.description
              : undefined,
        );
        response.content = {
          [PROBLEM_JSON]: {
            schema: { $ref: '#/components/schemas/ProblemDetails' },
            example,
          },
        };
        response.headers = {
          ...response.headers,
          'X-Request-Id': {
            description: 'Identificador de solicitud para correlación.',
            schema: { type: 'string' },
          },
        };
      }
    }
  }
  return document;
}
