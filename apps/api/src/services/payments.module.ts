import { Module } from '@nestjs/common';
import { RuntimeModule } from '../common/runtime.module';
import { PaymentsModule } from '../modules/payments/payments.module';
import { ServiceDocumentController } from './service-document.controller';
import { ServiceHealthController } from './service-health.controller';

@Module({
  imports: [RuntimeModule, PaymentsModule],
  controllers: [ServiceHealthController, ServiceDocumentController],
})
export class PaymentsServiceModule {}
