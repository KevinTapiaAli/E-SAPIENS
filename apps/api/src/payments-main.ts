import { bootstrapService } from './services/bootstrap';
import { PaymentsServiceModule } from './services/payments.module';

void bootstrapService(PaymentsServiceModule, {
  serviceName: 'service-payments',
  defaultPort: 4005,
});
