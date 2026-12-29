export interface CheckoutRequest {
  orderId: string;
  orderNumber: string;
  amountCents: number;
  customerEmail: string;
  expiresAt: Date;
}
export interface CheckoutSession {
  id: string;
  url: string | null;
  orderId: string | null;
  amountCents: number;
  currency: string;
  paymentStatus: string;
  status: string;
  paymentIntentId: string | null;
}
export interface PaymentEvent {
  id: string;
  type: string;
  session: CheckoutSession;
}
export class PaymentGatewayError extends Error {
  constructor(public readonly definitive: boolean) {
    super(
      definitive
        ? 'Le prestataire de paiement a refusé la création de session'
        : 'État du prestataire de paiement à réconcilier',
    );
  }
}
/** Port externe : seules les implémentations de test peuvent simuler un paiement. */
export abstract class PaymentGateway {
  abstract get configured(): boolean;
  abstract createCheckout(request: CheckoutRequest): Promise<CheckoutSession>;
  abstract retrieveSession(id: string): Promise<CheckoutSession>;
  abstract verifyEvent(rawBody: Buffer, signature: string): PaymentEvent;
}
