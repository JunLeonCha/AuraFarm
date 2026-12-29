import {
  Injectable,
  BadRequestException,
  ServiceUnavailableException,
} from '@nestjs/common';
import Stripe from 'stripe';
import {
  PaymentGateway,
  PaymentGatewayError,
  type CheckoutRequest,
  type CheckoutSession,
  type PaymentEvent,
} from '../../application/payment-gateway.js';
import { settings } from '../../application/config.js';
@Injectable()
export class PaymentsService extends PaymentGateway {
  private client: Stripe | null = null;
  get configured() {
    return (
      !!process.env.STRIPE_SECRET_KEY?.startsWith('sk_test_') &&
      !process.env.STRIPE_SECRET_KEY.includes('REPLACE')
    );
  }
  private stripe() {
    if (!this.configured)
      throw new ServiceUnavailableException('Stripe test non configuré');
    this.client ??= new Stripe(process.env.STRIPE_SECRET_KEY!, {
      maxNetworkRetries: 2,
      timeout: 15000,
    });
    return this.client;
  }
  private present(session: Stripe.Checkout.Session): CheckoutSession {
    return {
      id: session.id,
      url: session.url,
      orderId: session.metadata?.orderId ?? session.client_reference_id,
      amountCents: session.amount_total ?? 0,
      currency: session.currency ?? '',
      paymentStatus: session.payment_status,
      status: session.status ?? '',
      paymentIntentId:
        typeof session.payment_intent === 'string'
          ? session.payment_intent
          : (session.payment_intent?.id ?? null),
    };
  }
  async createCheckout(request: CheckoutRequest): Promise<CheckoutSession> {
    try {
      return this.present(
        await this.stripe().checkout.sessions.create(
          {
            mode: 'payment',
            allowed_payment_method_types: ['card'],
            customer_email: request.customerEmail,
            client_reference_id: request.orderId,
            metadata: { orderId: request.orderId },
            line_items: [
              {
                quantity: 1,
                price_data: {
                  currency: 'eur',
                  unit_amount: request.amountCents,
                  product_data: { name: 'Commande ' + request.orderNumber },
                },
              },
            ],
            success_url:
              settings.appUrl + '/paiement/succes?orderId=' + request.orderId,
            cancel_url:
              settings.appUrl +
              '/paiement/annulation?orderId=' +
              request.orderId,
            expires_at: Math.floor(request.expiresAt.getTime() / 1000),
          },
          { idempotencyKey: 'aura_checkout_' + request.orderId },
        ),
      );
    } catch (error) {
      throw new PaymentGatewayError(
        error instanceof Stripe.errors.StripeInvalidRequestError ||
          error instanceof Stripe.errors.StripeAuthenticationError ||
          error instanceof Stripe.errors.StripePermissionError,
      );
    }
  }
  async retrieveSession(id: string): Promise<CheckoutSession> {
    return this.present(await this.stripe().checkout.sessions.retrieve(id));
  }
  verifyEvent(rawBody: Buffer, signature: string): PaymentEvent {
    if (!process.env.STRIPE_WEBHOOK_SECRET)
      throw new ServiceUnavailableException(
        'Secret webhook Stripe non configuré',
      );
    try {
      const event = Stripe.webhooks.constructEvent(
        rawBody,
        signature,
        process.env.STRIPE_WEBHOOK_SECRET,
      );
      return {
        id: event.id,
        type: event.type,
        session: this.present(event.data.object as Stripe.Checkout.Session),
      };
    } catch {
      throw new BadRequestException('Signature ou événement Stripe invalide');
    }
  }
}
