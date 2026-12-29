import { Module } from '@nestjs/common';
import { AdminService } from './admin.service.js';
import { AdminController } from './admin.controller.js';
import { OrdersModule } from '../orders/orders.module.js';
@Module({
  imports: [OrdersModule],
  providers: [AdminService],
  controllers: [AdminController],
})
export class AdminModule {}
