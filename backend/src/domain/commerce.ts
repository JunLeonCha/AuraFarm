/** Règles du domaine : aucune dépendance au transport, à Nest, Prisma ou Stripe. */
export class DomainError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly statusCode = 422,
  ) {
    super(message);
    this.name = 'DomainError';
  }
}

function assertCents(value: number, field: string): void {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new DomainError(
      'INVALID_AMOUNT',
      `${field} doit être un entier positif ou nul en centimes.`,
    );
  }
}

export function assertQuantity(quantity: number, max = 10): void {
  if (
    !Number.isSafeInteger(max) ||
    max < 1 ||
    !Number.isSafeInteger(quantity) ||
    quantity < 1 ||
    quantity > max
  ) {
    throw new DomainError(
      'INVALID_QUANTITY',
      `La quantité doit être un entier compris entre 1 et ${max}.`,
      400,
    );
  }
}

export function availableStock(onHand: number, reserved: number): number {
  if (
    !Number.isSafeInteger(onHand) ||
    !Number.isSafeInteger(reserved) ||
    onHand < 0 ||
    reserved < 0 ||
    reserved > onHand
  ) {
    throw new DomainError(
      'INVALID_STOCK',
      'Le stock physique et le stock réservé sont incohérents.',
      409,
    );
  }
  return onHand - reserved;
}

export interface PricedLine {
  priceCents: number;
  quantity: number;
}

/** Les prix sont TTC. La TVA de démonstration à 20 % est extraite, jamais ajoutée. */
export function calculateTotals(
  items: readonly PricedLine[],
  shippingFeeCents: number,
  freeShippingThresholdCents: number,
): {
  subtotalCents: number;
  shippingCents: number;
  taxCents: number;
  totalCents: number;
} {
  assertCents(shippingFeeCents, 'Les frais de livraison');
  assertCents(freeShippingThresholdCents, 'Le seuil de livraison offerte');
  const subtotalCents = items.reduce((sum, item) => {
    assertCents(item.priceCents, 'Le prix');
    // Le plafond par ligne relève du cas d'utilisation ; ici seule l'intégrité est vérifiée.
    if (!Number.isSafeInteger(item.quantity) || item.quantity < 1) {
      throw new DomainError(
        'INVALID_QUANTITY',
        'La quantité doit être un entier strictement positif.',
        400,
      );
    }
    const total = sum + item.priceCents * item.quantity;
    assertCents(total, 'Le sous-total');
    return total;
  }, 0);
  const shippingCents =
    items.length === 0 || subtotalCents >= freeShippingThresholdCents
      ? 0
      : shippingFeeCents;
  const totalCents = subtotalCents + shippingCents;
  assertCents(totalCents, 'Le total');
  return {
    subtotalCents,
    shippingCents,
    taxCents: Math.round(totalCents / 6),
    totalCents,
  };
}

export type OrderStatus =
  | 'PENDING_PAYMENT'
  | 'PAID'
  | 'PREPARING'
  | 'SHIPPED'
  | 'DELIVERED'
  | 'CANCELLED'
  | 'REFUNDED';

export function assertTransition(from: string, to: string): void {
  const next: Readonly<Record<string, string>> = {
    PAID: 'PREPARING',
    PREPARING: 'SHIPPED',
    SHIPPED: 'DELIVERED',
  };
  if (next[from] !== to) {
    throw new DomainError(
      'INVALID_ORDER_TRANSITION',
      'Cette transition logistique est interdite.',
      409,
    );
  }
}

export interface PaymentReference {
  sessionId: string;
  orderId: string;
  amountCents: number;
  currency: string;
}

/** À appeler uniquement après vérification cryptographique de l'événement par l'adaptateur. */
export function validatePayment(
  received: PaymentReference & { paymentStatus: string },
  expected: PaymentReference,
): void {
  assertCents(received.amountCents, 'Le montant reçu');
  assertCents(expected.amountCents, 'Le montant attendu');
  if (
    !expected.sessionId ||
    !expected.orderId ||
    received.sessionId !== expected.sessionId ||
    received.orderId !== expected.orderId ||
    received.amountCents !== expected.amountCents ||
    received.currency.toLowerCase() !== 'eur' ||
    expected.currency.toLowerCase() !== 'eur' ||
    received.paymentStatus !== 'paid'
  ) {
    throw new DomainError(
      'PAYMENT_MISMATCH',
      'Le paiement ne correspond pas à la commande attendue.',
      409,
    );
  }
}
