import type { CheckoutSession, PaymentEvent } from './payment-gateway.js';

export interface OrderView {
  id: string;
  orderNumber: string;
  status: string;
  userId: string;
  currency: string;
  subtotalCents: number;
  shippingCents: number;
  taxCents: number;
  totalCents: number;
  addressSnapshot: unknown;
  createdAt: Date;
  items: {
    id: string;
    variantId: string;
    skuSnapshot: string;
    productNameSnapshot: string;
    quantity: number;
    unitPriceCents: number;
    totalCents: number;
  }[];
  payment: {
    id: string;
    status: string;
    stripeSessionId: string | null;
    checkoutUrl: string | null;
    amountCents: number;
    currency: string;
  } | null;
}
export interface CheckoutAttempt {
  id: string;
  orderNumber: string;
  totalCents: number;
  status: string;
  customerEmail: string;
  expiresAt: Date;
  payment: OrderView['payment'];
}
/** Port de persistance transactionnelle du contexte commande. Aucun type ORM ne traverse la frontière. */
export abstract class OrderStore {
  abstract reserve(
    userId: string,
    addressId: string,
    idempotencyKey: string,
    expiresAt: Date,
  ): Promise<CheckoutAttempt>;
  abstract attachSession(
    orderId: string,
    session: CheckoutSession,
  ): Promise<void>;
  abstract cancelAttempt(orderId: string): Promise<void>;
  abstract processEvent(
    event: PaymentEvent,
  ): Promise<{ received: boolean; duplicate?: boolean; ignored?: boolean }>;
  abstract list(userId: string | null): Promise<OrderView[]>;
  abstract get(id: string, userId: string | null): Promise<OrderView>;
  abstract advance(
    id: string,
    status: 'PREPARING' | 'SHIPPED' | 'DELIVERED',
    actorId: string,
  ): Promise<OrderView>;
  abstract expiredSessions(): Promise<{ orderId: string; sessionId: string }[]>;
  abstract unsettledAttempts(): Promise<CheckoutAttempt[]>;
}
