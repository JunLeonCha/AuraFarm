import {
  Body,
  Controller,
  Get,
  Headers,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
  type RawBodyRequest,
  Req,
  UseGuards,
  BadRequestException,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import { OrdersService } from './orders.service.js';
import { CheckoutDto } from '../../application/dtos.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth/jwt-auth.guard.js';
import type { AuthenticatedRequest } from '../../application/types.js';
@ApiTags('Commandes et paiement')
@Controller()
export class OrdersController {
  constructor(@Inject(OrdersService) private readonly orders: OrdersService) {}
  @Post('checkout/sessions')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  checkout(@Req() req: AuthenticatedRequest, @Body() dto: CheckoutDto) {
    return this.orders.checkout(req.user.id, dto);
  }
  @Get('orders')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  list(@Req() req: AuthenticatedRequest) {
    return this.orders.list(req.user.id);
  }
  @Get('orders/:id')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  get(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.orders.get(id, req.user.id);
  }
  @Post('webhooks/stripe')
  @Throttle({ default: { limit: 300, ttl: 60000 } })
  webhook(
    @Req() req: RawBodyRequest<Request>,
    @Headers('stripe-signature') signature: string,
  ) {
    if (!req.rawBody || !signature)
      throw new BadRequestException('Signature Stripe requise');
    return this.orders.webhook(req.rawBody, signature);
  }
}
