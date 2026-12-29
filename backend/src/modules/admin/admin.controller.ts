import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, PartialType } from '@nestjs/swagger';
import { AdminService } from './admin.service.js';
import { OrdersService } from '../orders/orders.service.js';
import {
  CategoryDto,
  ProductDto,
  UpdateProductDto,
  VariantDto,
  InventoryDto,
  StatusDto,
} from '../../application/dtos.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth/jwt-auth.guard.js';
import { RolesGuard } from '../../common/guards/roles/roles.guard.js';
import { Roles } from '../../common/decorators/roles/roles.decorator.js';
import type { AuthenticatedRequest } from '../../application/types.js';
class UpdateVariantDto extends PartialType(VariantDto) {}
class UpdateCategoryDto extends PartialType(CategoryDto) {}
@ApiTags('Administration')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('ADMIN')
@Controller('admin')
export class AdminController {
  constructor(
    @Inject(AdminService) private readonly admin: AdminService,
    @Inject(OrdersService) private readonly orders: OrdersService,
  ) {}
  @Get('categories') categories() {
    return this.admin.categories();
  }
  @Post('categories') createCategory(@Body() dto: CategoryDto) {
    return this.admin.category(dto);
  }
  @Patch('categories/:id') updateCategory(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCategoryDto,
  ) {
    return this.admin.category(dto as CategoryDto, id);
  }
  @Get('products') products() {
    return this.admin.products();
  }
  @Post('products') createProduct(
    @Body() dto: ProductDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.admin.createProduct(dto, req.user.id);
  }
  @Patch('products/:id') updateProduct(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateProductDto,
  ) {
    return this.admin.updateProduct(id, dto);
  }
  @Post('products/:id/variants') createVariant(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: VariantDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.admin.createVariant(id, dto, req.user.id);
  }
  @Patch('products/:id/variants/:variantId') updateVariant(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('variantId', ParseUUIDPipe) variantId: string,
    @Body() dto: UpdateVariantDto,
  ) {
    return this.admin.updateVariant(id, variantId, dto);
  }
  @Patch('inventory/:variantId') inventory(
    @Param('variantId', ParseUUIDPipe) variantId: string,
    @Body() dto: InventoryDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.admin.adjustStock(variantId, dto, req.user.id);
  }
  @Get('orders') ordersList() {
    return this.orders.list(null);
  }
  @Get('orders/:id') order(@Param('id', ParseUUIDPipe) id: string) {
    return this.orders.get(id, null);
  }
  @Patch('orders/:id/status') status(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: StatusDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.orders.advance(id, dto.status, req.user.id);
  }
}
