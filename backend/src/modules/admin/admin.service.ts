import {
  Inject,
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { productInclude, presentProduct } from '../catalog/catalog.service.js';
import type {
  CategoryDto,
  ProductDto,
  UpdateProductDto,
  VariantDto,
  InventoryDto,
} from '../../application/dtos.js';
@Injectable()
export class AdminService {
  constructor(@Inject(PrismaService) private readonly db: PrismaService) {}
  categories() {
    return this.db.category.findMany({ orderBy: { name: 'asc' } });
  }
  category(dto: CategoryDto, id?: string) {
    return id
      ? this.db.category.update({ where: { id }, data: dto })
      : this.db.category.create({ data: dto });
  }
  async products() {
    return (
      await this.db.product.findMany({
        include: productInclude,
        orderBy: { createdAt: 'desc' },
      })
    ).map((product) => presentProduct(product, true));
  }
  async createProduct(dto: ProductDto, actorId: string) {
    const { images, variants, ...product } = dto;
    return this.db.transaction(async (tx) => {
      const created = await tx.product.create({
        data: {
          ...product,
          images: {
            create: images.map((image, sortOrder) => ({
              url: image.url,
              altText: image.altText,
              sortOrder,
            })),
          },
          variants: { create: variants },
        },
        include: productInclude,
      });
      for (const variant of created.variants)
        await tx.inventoryAdjustment.create({
          data: {
            variantId: variant.id,
            actorId,
            oldStock: 0,
            newStock: variant.stockOnHand,
            reason: 'Stock initial à la création de la variante',
          },
        });
      return presentProduct(created, true);
    });
  }
  async updateProduct(id: string, dto: UpdateProductDto) {
    const { images, ...data } = dto;
    return this.db.transaction(async (tx) => {
      if (!(await tx.product.findUnique({ where: { id } })))
        throw new NotFoundException('Bijou introuvable');
      if (images) {
        await tx.productImage.deleteMany({ where: { productId: id } });
        await tx.productImage.createMany({
          data: images.map((image, sortOrder) => ({
            url: image.url,
            altText: image.altText,
            sortOrder,
            productId: id,
          })),
        });
      }
      return presentProduct(
        await tx.product.update({
          where: { id },
          data,
          include: productInclude,
        }),
        true,
      );
    });
  }
  async createVariant(productId: string, dto: VariantDto, actorId: string) {
    return this.db.transaction(async (tx) => {
      if (!(await tx.product.findUnique({ where: { id: productId } })))
        throw new NotFoundException('Bijou introuvable');
      const variant = await tx.productVariant.create({
        data: Object.assign({}, dto, { productId }),
      });
      await tx.inventoryAdjustment.create({
        data: {
          variantId: variant.id,
          actorId,
          oldStock: 0,
          newStock: variant.stockOnHand,
          reason: 'Stock initial à la création de la variante',
        },
      });
      return variant;
    });
  }
  async updateVariant(productId: string, id: string, dto: Partial<VariantDto>) {
    return this.db.transaction(async (tx) => {
      const variant = await tx.productVariant.findFirst({
        where: { id, productId },
      });
      if (!variant) throw new NotFoundException('Variante introuvable');
      if (
        dto.stockOnHand !== undefined &&
        dto.stockOnHand !== variant.stockOnHand
      )
        throw new ConflictException(
          'Utiliser la gestion de stock avec une raison pour modifier la quantité physique',
        );
      const { stockOnHand: _, ...data } = dto;
      return tx.productVariant.update({ where: { id }, data });
    });
  }
  async adjustStock(id: string, dto: InventoryDto, actorId: string) {
    return this.db.transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "ProductVariant" WHERE id=${id}::uuid FOR UPDATE`;
      const variant = await tx.productVariant.findUnique({ where: { id } });
      if (!variant) throw new NotFoundException('Variante introuvable');
      if (dto.stockOnHand < variant.stockReserved)
        throw new ConflictException(
          'Le stock physique ne peut pas être inférieur au stock réservé',
        );
      const changed = await tx.productVariant.update({
        where: { id },
        data: { stockOnHand: dto.stockOnHand },
      });
      await tx.inventoryAdjustment.create({
        data: {
          variantId: id,
          actorId,
          oldStock: variant.stockOnHand,
          newStock: dto.stockOnHand,
          reason: dto.reason,
        },
      });
      return {
        ...changed,
        availableStock: changed.stockOnHand - changed.stockReserved,
      };
    });
  }
}
