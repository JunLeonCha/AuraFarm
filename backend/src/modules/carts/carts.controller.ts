import {
  Body,
  Controller,
  Delete,
  Get,
  Inject,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CartsService } from './carts.service.js';
import {
  CartItemDto,
  MergeCartDto,
  QuantityDto,
} from '../../application/dtos.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth/jwt-auth.guard.js';
import type { AuthenticatedRequest } from '../../application/types.js';
@ApiTags('Panier')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('cart')
export class CartsController {
  constructor(@Inject(CartsService) private readonly carts: CartsService) {}
  @Get() get(@Req() req: AuthenticatedRequest) {
    return this.carts.get(req.user.id);
  }
  @Post('items') add(
    @Req() req: AuthenticatedRequest,
    @Body() dto: CartItemDto,
  ) {
    return this.carts.add(req.user.id, dto);
  }
  @Patch('items/:id') update(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: QuantityDto,
  ) {
    return this.carts.update(req.user.id, id, dto.quantity);
  }
  @Delete('items/:id') remove(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.carts.remove(req.user.id, id);
  }
  @Post('merge') merge(
    @Req() req: AuthenticatedRequest,
    @Body() dto: MergeCartDto,
  ) {
    return this.carts.merge(req.user.id, dto.items);
  }
}
