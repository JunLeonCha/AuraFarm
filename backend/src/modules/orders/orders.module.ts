import { Module } from '@nestjs/common';
import { OrdersService } from './orders.service.js';
import { OrdersController } from './orders.controller.js';
import { OrderRepositoryService } from './infrastructure/order-repository/order-repository.service.js';
import { OrderStore } from '../../application/order-store.js';
import { PaymentsModule } from '../payments/payments.module.js';
@Module({
  imports: [PaymentsModule],
  providers: [
    OrdersService,
    { provide: OrderStore, useClass: OrderRepositoryService },
  ],
  controllers: [OrdersController],
  exports: [OrdersService, OrderStore],
})
export class OrdersModule {}
