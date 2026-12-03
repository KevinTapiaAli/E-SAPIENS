import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { RuntimeModule } from '../common/runtime.module';
import { DatabaseModule } from '../infrastructure/database/database.module';
import { RedisModule } from '../infrastructure/redis/redis.module';
import { PaymentsModule } from '../modules/payments/payments.module';
import { InternalServiceGuard } from './internal-security';
import { ServiceDocumentController } from './service-document.controller';
import { ServiceHealthController } from './service-health.controller';

@Module({
  imports: [RuntimeModule, DatabaseModule, RedisModule, PaymentsModule],
  controllers: [ServiceHealthController, ServiceDocumentController],
  providers: [{ provide: APP_GUARD, useClass: InternalServiceGuard }],
})
export class PaymentsServiceModule {}
