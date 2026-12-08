import { IncomingMessage, ServerResponse } from 'node:http';
import { Global, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_FILTER } from '@nestjs/core';
import { LoggerModule } from 'nestjs-pino';
import { GlobalExceptionFilter } from './http/filters/global-exception.filter';
import { normalizeRequestId } from './http/request-context';

@Global()
@Module({
  exports: [ConfigModule, LoggerModule],
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['../../.env', '.env'],
    }),

    LoggerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        const nodeEnv = configService.get<string>('NODE_ENV');
        const appEnv = configService.get<string>('APP_ENV');
        // pino-pretty runs in a worker thread; in tests it can keep Jest alive.
        const prettyLogging =
          nodeEnv !== 'production' &&
          nodeEnv !== 'test' &&
          appEnv !== 'compose-demo' &&
          appEnv !== 'test';

        return {
          pinoHttp: {
            level: prettyLogging ? 'debug' : 'info',

            genReqId: (req: IncomingMessage, res: ServerResponse) => {
              const requestId = normalizeRequestId(
                res.getHeader('X-Request-Id') ?? req.headers['x-request-id'],
              );

              res.setHeader('X-Request-Id', requestId);

              return requestId;
            },

            redact: {
              paths: [
                'req.headers',
                'req.headers["x-internal-service-token"]',
                'req.headers.cookie',
                'req.headers["x-esapiens-visitor"]',
                'res.headers["set-cookie"]',
                'req.body.password',
                'req.body.currentPassword',
                'req.body.newPassword',
                'res.body.temporaryPassword',
              ],
              censor: '[REDACTED]',
            },

            customProps: () => ({
              service:
                configService.get<string>('SERVICE_NAME') ?? 'esapiens-api',
            }),

            transport: prettyLogging
              ? {
                  target: 'pino-pretty',
                  options: {
                    colorize: true,
                    singleLine: true,
                    translateTime: 'SYS:standard',
                  },
                }
              : undefined,
          },
        };
      },
    }),
  ],

  providers: [
    {
      provide: APP_FILTER,
      useClass: GlobalExceptionFilter,
    },
  ],
})
export class RuntimeModule {}
