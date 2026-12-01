import { PaymentsServiceModule } from './services/payments.module';
import { startService } from './services/bootstrap';

void startService(PaymentsServiceModule, 'payments', 4005);
