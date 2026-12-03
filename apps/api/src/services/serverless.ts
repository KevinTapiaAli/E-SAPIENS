import type { INestApplication, Type } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { Logger } from 'nestjs-pino';
import { configureHttp } from '../common/http/configure-http';
import { configureGatewayCors } from '../common/http/gateway-cors';
import { createApiDocument, setupApiSwagger } from '../common/http/swagger';
import { ServiceDocumentController } from './service-document.controller';

/** Reuse one initialized Nest application per function instance. */
export function createServerlessHandler(module: Type<unknown>, name: string) {
  let application: Promise<INestApplication> | undefined;
  let stage = 'create';
  async function initialize() {
    stage = 'create';
    const app = await NestFactory.create(module, {
      bufferLogs: true,
      abortOnError: false,
    });
    try {
      app.useLogger(app.get(Logger));
      stage = 'http';
      configureHttp(app);
      stage = 'swagger';
      if (name === 'gateway') {
        configureGatewayCors(app);
        setupApiSwagger(app);
      }
      if (name === 'identity' || name === 'academic' || name === 'payments') {
        app.get(ServiceDocumentController).document = createApiDocument(app);
      }
      stage = 'init';
      await app.init();
      return app;
    } catch (error) {
      await app.close();
      throw error;
    }
  }
  return async (request: IncomingMessage, response: ServerResponse) => {
    application ??= initialize().catch((error: unknown) => {
      const failure = error as { name?: string; code?: string; stack?: string };
      console.error('Service initialization failed', {
        service: name,
        stage,
        type: failure?.name,
        code: failure?.code,
        frames: failure?.stack
          ?.split('\n')
          .filter((line) => /^\s+at /.test(line))
          .slice(0, 3),
      });
      application = undefined;
      // Never expose connection strings or bootstrap internals to clients/logs.
      throw new Error('SERVICE_INITIALIZATION_FAILED');
    });
    const app = await application;
    app.getHttpAdapter().getInstance()(request, response);
  };
}
