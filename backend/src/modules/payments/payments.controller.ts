import { Controller, Get, Inject } from '@nestjs/common';
import { PaymentGateway } from '../../application/payment-gateway.js';
@Controller('payments')
export class PaymentsController {
  constructor(
    @Inject(PaymentGateway) private readonly gateway: PaymentGateway,
  ) {}
  @Get('config') config() {
    return { configured: this.gateway.configured, testMode: true };
  }
}
