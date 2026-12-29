import { Controller, Get, Inject, Param, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CatalogService } from './catalog.service.js';
import { ProductQueryDto } from '../../application/dtos.js';
import { settings } from '../../application/config.js';
@ApiTags('Catalogue')
@Controller()
export class CatalogController {
  constructor(
    @Inject(CatalogService) private readonly catalog: CatalogService,
  ) {}
  @Get('categories') categories() {
    return this.catalog.categories();
  }
  @Get('products') products(@Query() query: ProductQueryDto) {
    return this.catalog.products(query);
  }
  @Get('products/:slug') product(@Param('slug') slug: string) {
    return this.catalog.product(slug);
  }
  @Get('shop/config') config() {
    return {
      shippingFeeCents: settings.shippingFeeCents,
      freeShippingThresholdCents: settings.freeShippingThresholdCents,
      maxLineQuantity: settings.maxLineQuantity,
      currency: 'EUR',
    };
  }
}
