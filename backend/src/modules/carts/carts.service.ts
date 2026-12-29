import {
  Injectable,
  Inject,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import type { CartItemDto } from '../../application/dtos.js';
import { settings } from '../../application/config.js';
import {
  availableStock,
  assertQuantity,
  calculateTotals,
} from '../../domain/commerce.js';
import { Prisma } from '../../generated/prisma/client.js';
const cartInclude = {
  items: {
    orderBy: { createdAt: 'asc' as const },
    include: {
      variant: {
        include: {
          product: {
            include: { images: { orderBy: { sortOrder: 'asc' as const } } },
          },
        },
      },
    },
  },
} satisfies Prisma.CartInclude;
@Injectable()
export class CartsService {
  constructor(@Inject(PrismaService) private readonly db: PrismaService) {}
  async get(userId: string) {
    const cart = await this.db.cart.upsert({
      where: { userId },
      create: { userId },
      update: {},
      include: cartInclude,
    });
    const items = cart.items.map((item) => ({
      ...item,
      variant: {
        ...item.variant,
        availableStock: availableStock(
          item.variant.stockOnHand,
          item.variant.stockReserved,
        ),
      },
    }));
    return {
      ...cart,
      items,
      ...calculateTotals(
        items.map((item) => ({
          priceCents: item.variant.priceCents,
          quantity: item.quantity,
        })),
        settings.shippingFeeCents,
        settings.freeShippingThresholdCents,
      ),
    };
  }
  private async lockedCart(tx: Prisma.TransactionClient, userId: string) {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${userId}))`;
    return tx.cart.upsert({
      where: { userId },
      create: { userId },
      update: {},
    });
  }
  async add(userId: string, dto: CartItemDto) {
    assertQuantity(dto.quantity, settings.maxLineQuantity);
    await this.db.transaction(async (tx) => {
      const cart = await this.lockedCart(tx, userId);
      const variant = await tx.productVariant.findFirst({
        where: {
          id: dto.variantId,
          isActive: true,
          product: { isActive: true, category: { isActive: true } },
        },
      });
      if (!variant) throw new NotFoundException('Variante indisponible');
      const existing = await tx.cartItem.findUnique({
        where: { cartId_variantId: { cartId: cart.id, variantId: variant.id } },
      });
      const quantity = (existing?.quantity ?? 0) + dto.quantity;
      assertQuantity(quantity, settings.maxLineQuantity);
      if (quantity > availableStock(variant.stockOnHand, variant.stockReserved))
        throw new ConflictException('Quantité non disponible');
      await tx.cartItem.upsert({
        where: { cartId_variantId: { cartId: cart.id, variantId: variant.id } },
        create: { cartId: cart.id, variantId: variant.id, quantity },
        update: { quantity },
      });
    });
    return this.get(userId);
  }
  async update(userId: string, id: string, quantity: number) {
    assertQuantity(quantity, settings.maxLineQuantity);
    await this.db.transaction(async (tx) => {
      await this.lockedCart(tx, userId);
      const item = await tx.cartItem.findFirst({
        where: { id, cart: { userId } },
        include: {
          variant: { include: { product: { include: { category: true } } } },
        },
      });
      if (!item) throw new NotFoundException('Ligne introuvable');
      if (
        !item.variant.isActive ||
        !item.variant.product.isActive ||
        !item.variant.product.category.isActive ||
        quantity >
          availableStock(item.variant.stockOnHand, item.variant.stockReserved)
      )
        throw new ConflictException('Quantité non disponible');
      await tx.cartItem.update({ where: { id }, data: { quantity } });
    });
    return this.get(userId);
  }
  async remove(userId: string, id: string) {
    const removed = await this.db.cartItem.deleteMany({
      where: { id, cart: { userId } },
    });
    if (!removed.count) throw new NotFoundException('Ligne introuvable');
    return this.get(userId);
  }
  async merge(userId: string, incoming: CartItemDto[]) {
    const adjustments: {
      variantId: string;
      requestedQuantity: number;
      quantity: number;
      message: string;
    }[] = [];
    await this.db.transaction(async (tx) => {
      const cart = await this.lockedCart(tx, userId);
      for (const line of incoming) {
        const variant = await tx.productVariant.findFirst({
          where: {
            id: line.variantId,
            isActive: true,
            product: { isActive: true, category: { isActive: true } },
          },
        });
        const existing = await tx.cartItem.findUnique({
          where: {
            cartId_variantId: { cartId: cart.id, variantId: line.variantId },
          },
        });
        const requestedQuantity = (existing?.quantity ?? 0) + line.quantity;
        const quantity = Math.min(
          requestedQuantity,
          settings.maxLineQuantity,
          variant
            ? availableStock(variant.stockOnHand, variant.stockReserved)
            : 0,
        );
        if (requestedQuantity !== quantity)
          adjustments.push({
            variantId: line.variantId,
            requestedQuantity,
            quantity,
            message:
              'Quantité ajustée à la disponibilité et au plafond par article',
          });
        if (quantity > 0)
          await tx.cartItem.upsert({
            where: {
              cartId_variantId: { cartId: cart.id, variantId: line.variantId },
            },
            create: { cartId: cart.id, variantId: line.variantId, quantity },
            update: { quantity },
          });
        else if (existing)
          await tx.cartItem.delete({ where: { id: existing.id } });
      }
    });
    return { ...(await this.get(userId)), adjustments };
  }
}
