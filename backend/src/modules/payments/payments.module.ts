import { Module } from '@nestjs/common';
import { PaymentsService } from './payments.service.js';
import { PaymentsController } from './payments.controller.js';
import { PaymentGateway } from '../../application/payment-gateway.js';
@Module({
  providers: [{ provide: PaymentGateway, useClass: PaymentsService }],
  controllers: [PaymentsController],
  exports: [PaymentGateway],
})
export class PaymentsModule {}
