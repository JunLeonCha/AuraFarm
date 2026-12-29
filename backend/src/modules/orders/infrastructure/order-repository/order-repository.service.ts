import {
  Injectable,
  Inject,
  NotFoundException,
  ConflictException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../../../../prisma/prisma.service.js';
import { Prisma } from '../../../../generated/prisma/client.js';
import {
  OrderStore,
  type CheckoutAttempt,
  type OrderView,
} from '../../../../application/order-store.js';
import type {
  CheckoutSession,
  PaymentEvent,
} from '../../../../application/payment-gateway.js';
import {
  assertQuantity,
  assertTransition,
  calculateTotals,
  DomainError,
  validatePayment,
} from '../../../../domain/commerce.js';
import { settings } from '../../../../application/config.js';

const include = {
  items: true,
  payment: true,
  statusHistory: { orderBy: { changedAt: 'asc' as const } },
  user: { select: { email: true, firstName: true, lastName: true } },
} satisfies Prisma.OrderInclude;
@Injectable()
export class OrderRepositoryService extends OrderStore {
  constructor(@Inject(PrismaService) private readonly db: PrismaService) {
    super();
  }
  async reserve(
    userId: string,
    addressId: string,
    idempotencyKey: string,
    expiresAt: Date,
  ): Promise<CheckoutAttempt> {
    return this.db.transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${userId}))`;
      const existing = await tx.order.findUnique({
        where: { userId_idempotencyKey: { userId, idempotencyKey } },
        include: { ...include, reservations: true },
      });
      if (existing) {
        if ((existing.addressSnapshot as { id?: string }).id !== addressId)
          throw new ConflictException(
            'Cette clé de requête est déjà utilisée avec une autre adresse',
          );
        return {
          id: existing.id,
          orderNumber: existing.orderNumber,
          status: existing.status,
          totalCents: existing.totalCents,
          customerEmail: existing.user.email,
          expiresAt: existing.reservations[0]?.expiresAt ?? expiresAt,
          payment: existing.payment,
        };
      }
      const address = await tx.address.findFirst({
        where: { id: addressId, userId },
      });
      if (!address) throw new NotFoundException('Adresse introuvable');
      const cart = await tx.cart.findUnique({
        where: { userId },
        include: {
          items: {
            orderBy: { variantId: 'asc' },
            include: {
              variant: {
                include: { product: { include: { category: true } } },
              },
            },
          },
        },
      });
      if (!cart?.items.length)
        throw new UnprocessableEntityException('Le panier est vide');
      for (const item of cart.items) {
        assertQuantity(item.quantity, settings.maxLineQuantity);
        if (
          !item.variant.isActive ||
          !item.variant.product.isActive ||
          !item.variant.product.category.isActive
        )
          throw new ConflictException('Un article du panier est indisponible');
        const reserved =
          await tx.$executeRaw`UPDATE "ProductVariant" SET "stockReserved" = "stockReserved" + ${item.quantity}, "updatedAt" = NOW() WHERE id = ${item.variantId}::uuid AND "isActive" = true AND "stockOnHand" - "stockReserved" >= ${item.quantity}`;
        if (reserved !== 1)
          throw new DomainError(
            'INSUFFICIENT_STOCK',
            'Quantité non disponible',
            409,
          );
      }
      const totals = calculateTotals(
        cart.items.map((item) => ({
          priceCents: item.variant.priceCents,
          quantity: item.quantity,
        })),
        settings.shippingFeeCents,
        settings.freeShippingThresholdCents,
      );
      if (totals.totalCents > 2147483647)
        throw new DomainError(
          'ORDER_LIMIT_EXCEEDED',
          'Le montant de cette commande dépasse le plafond autorisé',
          422,
        );
      const { userId: _, createdAt: __, updatedAt: ___, ...snapshot } = address;
      const order = await tx.order.create({
        data: {
          userId,
          idempotencyKey,
          orderNumber:
            'AURA-' +
            new Date().getUTCFullYear() +
            '-' +
            randomUUID().slice(0, 8).toUpperCase(),
          ...totals,
          addressSnapshot: snapshot,
          items: {
            create: cart.items.map((item) => ({
              variantId: item.variantId,
              skuSnapshot: item.variant.sku,
              productNameSnapshot: item.variant.product.name,
              quantity: item.quantity,
              unitPriceCents: item.variant.priceCents,
              totalCents: item.quantity * item.variant.priceCents,
            })),
          },
          reservations: {
            create: cart.items.map((item) => ({
              variantId: item.variantId,
              quantity: item.quantity,
              expiresAt,
            })),
          },
          payment: {
            create: {
              amountCents: totals.totalCents,
              currency: 'EUR',
              status: 'CREATING',
            },
          },
          statusHistory: {
            create: { toStatus: 'PENDING_PAYMENT', actorId: userId },
          },
        },
        include,
      });
      return {
        id: order.id,
        orderNumber: order.orderNumber,
        status: order.status,
        totalCents: order.totalCents,
        customerEmail: order.user.email,
        expiresAt,
        payment: order.payment,
      };
    });
  }
  async attachSession(
    orderId: string,
    session: CheckoutSession,
  ): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${orderId}))`;
      const order = await tx.order.findUniqueOrThrow({
        where: { id: orderId },
        include: { payment: true },
      });
      if (
        session.orderId !== orderId ||
        session.amountCents !== order.totalCents ||
        session.currency.toLowerCase() !== 'eur'
      )
        throw new DomainError(
          'PAYMENT_MISMATCH',
          'Session de paiement incohérente',
          409,
        );
      if (
        order.payment?.stripeSessionId &&
        order.payment.stripeSessionId !== session.id
      )
        throw new ConflictException(
          'Une autre session existe pour cette commande',
        );
      await tx.payment.update({
        where: { orderId },
        data: {
          stripeSessionId: session.id,
          checkoutUrl: session.url,
          status: order.payment?.status === 'PAID' ? 'PAID' : 'PENDING',
        },
      });
    });
  }
  private async release(
    tx: Prisma.TransactionClient,
    orderId: string,
    paymentStatus: 'FAILED' | 'EXPIRED',
  ) {
    const changed = await tx.order.updateMany({
      where: { id: orderId, status: 'PENDING_PAYMENT' },
      data: { status: 'CANCELLED' },
    });
    if (!changed.count) return;
    const reservations = await tx.stockReservation.findMany({
      where: { orderId, status: 'RESERVED' },
      orderBy: { variantId: 'asc' },
    });
    for (const reservation of reservations) {
      await tx.stockReservation.update({
        where: { id: reservation.id },
        data: { status: 'RELEASED' },
      });
      await tx.productVariant.update({
        where: { id: reservation.variantId },
        data: { stockReserved: { decrement: reservation.quantity } },
      });
    }
    await tx.payment.update({
      where: { orderId },
      data: { status: paymentStatus },
    });
    await tx.orderStatusHistory.create({
      data: { orderId, fromStatus: 'PENDING_PAYMENT', toStatus: 'CANCELLED' },
    });
  }
  async cancelAttempt(orderId: string): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${orderId}))`;
      await this.release(tx, orderId, 'FAILED');
    });
  }
  async processEvent(
    event: PaymentEvent,
  ): Promise<{ received: boolean; duplicate?: boolean; ignored?: boolean }> {
    try {
      return await this.db.transaction(async (tx) => {
        if (
          await tx.stripeEvent.findUnique({
            where: { stripeEventId: event.id },
          })
        )
          return { received: true, duplicate: true };
        if (
          !['checkout.session.completed', 'checkout.session.expired'].includes(
            event.type,
          ) ||
          !event.session.orderId
        ) {
          await tx.stripeEvent.create({
            data: {
              stripeEventId: event.id,
              type: event.type,
              status: 'IGNORED',
            },
          });
          return { received: true, ignored: true };
        }
        const session = event.session;
        const orderId = session.orderId!;
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${orderId}))`;
        const order = await tx.order.findUnique({
          where: { id: orderId },
          include: { payment: true, reservations: true, items: true },
        });
        if (!order?.payment)
          throw new NotFoundException('Commande de paiement introuvable');
        if (!order.payment.stripeSessionId)
          throw new ConflictException(
            'Session en cours de rapprochement, réessayer',
          );
        const reference = {
          sessionId: order.payment.stripeSessionId,
          orderId,
          amountCents: order.totalCents,
          currency: order.currency,
        };
        if (
          session.id !== reference.sessionId ||
          session.amountCents !== reference.amountCents ||
          session.currency.toLowerCase() !== 'eur'
        )
          throw new DomainError(
            'PAYMENT_MISMATCH',
            'Session, montant ou devise incohérents',
            409,
          );
        if (
          event.type === 'checkout.session.completed' &&
          session.paymentStatus === 'paid'
        ) {
          validatePayment(
            {
              sessionId: session.id,
              orderId,
              amountCents: session.amountCents,
              currency: session.currency,
              paymentStatus: session.paymentStatus,
            },
            reference,
          );
          if (order.status === 'CANCELLED')
            throw new DomainError(
              'LATE_PAYMENT',
              'Paiement tardif nécessitant une réconciliation manuelle',
              409,
            );
          if (order.status === 'PENDING_PAYMENT') {
            const changed = await tx.order.updateMany({
              where: { id: orderId, status: 'PENDING_PAYMENT' },
              data: { status: 'PAID' },
            });
            if (changed.count) {
              for (const reservation of [...order.reservations].sort((a, b) =>
                a.variantId.localeCompare(b.variantId),
              )) {
                if (reservation.status !== 'RESERVED')
                  throw new ConflictException('Réservation incohérente');
                await tx.stockReservation.update({
                  where: { id: reservation.id },
                  data: { status: 'CONSUMED' },
                });
                await tx.productVariant.update({
                  where: { id: reservation.variantId },
                  data: {
                    stockOnHand: { decrement: reservation.quantity },
                    stockReserved: { decrement: reservation.quantity },
                  },
                });
              }
              await tx.payment.update({
                where: { orderId },
                data: {
                  status: 'PAID',
                  stripePaymentIntentId: session.paymentIntentId,
                },
              });
              await tx.orderStatusHistory.create({
                data: {
                  orderId,
                  fromStatus: 'PENDING_PAYMENT',
                  toStatus: 'PAID',
                },
              });
              const cart = await tx.cart.findUnique({
                where: { userId: order.userId },
              });
              if (cart)
                for (const item of order.items) {
                  const line = await tx.cartItem.findUnique({
                    where: {
                      cartId_variantId: {
                        cartId: cart.id,
                        variantId: item.variantId,
                      },
                    },
                  });
                  if (line) {
                    if (line.quantity <= item.quantity)
                      await tx.cartItem.delete({ where: { id: line.id } });
                    else
                      await tx.cartItem.update({
                        where: { id: line.id },
                        data: { quantity: { decrement: item.quantity } },
                      });
                  }
                }
            }
          }
        } else if (
          event.type === 'checkout.session.expired' &&
          session.status === 'expired' &&
          session.paymentStatus !== 'paid'
        ) {
          await this.release(tx, orderId, 'EXPIRED');
        }
        await tx.stripeEvent.create({
          data: {
            stripeEventId: event.id,
            orderId,
            type: event.type,
            status: 'PROCESSED',
          },
        });
        return { received: true };
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002' &&
        (await this.db.stripeEvent.findUnique({
          where: { stripeEventId: event.id },
        }))
      )
        return { received: true, duplicate: true };
      throw error;
    }
  }
  list(userId: string | null): Promise<OrderView[]> {
    return this.db.order.findMany({
      where: userId ? { userId } : {},
      include,
      orderBy: { createdAt: 'desc' },
    });
  }
  async get(id: string, userId: string | null): Promise<OrderView> {
    const order = await this.db.order.findFirst({
      where: { id, ...(userId ? { userId } : {}) },
      include,
    });
    if (!order) throw new NotFoundException('Commande introuvable');
    return order;
  }
  async advance(
    id: string,
    status: 'PREPARING' | 'SHIPPED' | 'DELIVERED',
    actorId: string,
  ): Promise<OrderView> {
    return this.db.transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${id}))`;
      const order = await tx.order.findUnique({ where: { id } });
      if (!order) throw new NotFoundException('Commande introuvable');
      assertTransition(order.status, status);
      const changed = await tx.order.updateMany({
        where: { id, status: order.status },
        data: { status },
      });
      if (!changed.count)
        throw new ConflictException('La commande a changé, réessayer');
      await tx.orderStatusHistory.create({
        data: {
          orderId: id,
          fromStatus: order.status,
          toStatus: status,
          actorId,
        },
      });
      return tx.order.findUniqueOrThrow({ where: { id }, include });
    });
  }
  async expiredSessions() {
    const payments = await this.db.payment.findMany({
      where: {
        status: 'PENDING',
        stripeSessionId: { not: null },
        order: {
          status: 'PENDING_PAYMENT',
          reservations: {
            some: { status: 'RESERVED', expiresAt: { lt: new Date() } },
          },
        },
      },
      select: { orderId: true, stripeSessionId: true },
      take: 100,
    });
    return payments.map((payment) => ({
      orderId: payment.orderId,
      sessionId: payment.stripeSessionId!,
    }));
  }
  async unsettledAttempts(): Promise<CheckoutAttempt[]> {
    const orders = await this.db.order.findMany({
      where: {
        status: 'PENDING_PAYMENT',
        payment: { is: { status: 'CREATING', stripeSessionId: null } },
      },
      include: {
        payment: true,
        reservations: true,
        user: { select: { email: true } },
      },
      take: 100,
      orderBy: { createdAt: 'asc' },
    });
    return orders.map((order) => ({
      id: order.id,
      orderNumber: order.orderNumber,
      totalCents: order.totalCents,
      status: order.status,
      customerEmail: order.user.email,
      expiresAt: order.reservations[0]?.expiresAt ?? order.createdAt,
      payment: order.payment,
    }));
  }
}
