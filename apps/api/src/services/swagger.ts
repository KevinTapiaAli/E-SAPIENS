import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { documentProblems } from '../common/http/problem-openapi';

export function createServiceDocument(app: INestApplication, name: string) {
  const config = new DocumentBuilder()
    .setTitle(`E-SAPIENS · ${name}`)
    .setDescription(
      'Servicio interno. En Authorize introduce INTERNAL_SERVICE_TOKEN de tu .env, sin prefijo Bearer. Los ejemplos son ficticios; Execute realiza operaciones reales. La clave no se incluye en esta documentación.',
    )
    .setVersion('1.0')
    .addApiKey(
      { type: 'apiKey', in: 'header', name: 'x-internal-service-token' },
      'internal-service',
    )
    .addCookieAuth(
      app.get(ConfigService).get<string>('APP_URL')?.startsWith('https:')
        ? '__Host-esapiens_session'
        : 'esapiens_session',
    )
    .addSecurityRequirements('internal-service')
    .build();
  const document = SwaggerModule.createDocument(app, config);
  for (const path of Object.values(document.paths)) {
    for (const method of ['get', 'post', 'put', 'patch', 'delete'] as const) {
      const operation = path[method];
      if (!operation) continue;
      // OpenAPI OR arrays must not allow a session to replace the internal key.
      operation.security = operation.security?.length
        ? operation.security.map((requirement) => ({
            ...requirement,
            'internal-service': [],
          }))
        : [{ 'internal-service': [] }];
      operation.responses['401'] ??= {
        description: 'Clave interna ausente o incorrecta.',
      };
      operation.responses['503'] ??= {
        description: 'Dependencias del servicio no disponibles.',
      };
    }
  }
  return documentProblems(document);
}

export function setupServiceSwagger(app: INestApplication, name: string) {
  SwaggerModule.setup('api/docs', app, createServiceDocument(app, name), {
    jsonDocumentUrl: 'api/docs-json',
    swaggerOptions: {
      persistAuthorization: false,
      displayRequestDuration: true,
      validatorUrl: null,
    },
  });
}
