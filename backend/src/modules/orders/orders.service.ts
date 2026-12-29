import {
  Inject,
  Injectable,
  ServiceUnavailableException,
  ConflictException,
  Logger,
} from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import {
  PaymentGateway,
  PaymentGatewayError,
} from '../../application/payment-gateway.js';
import { OrderStore } from '../../application/order-store.js';
import type { CheckoutDto } from '../../application/dtos.js';
@Injectable()
export class OrdersService {
  private readonly logger = new Logger(OrdersService.name);
  constructor(
    @Inject(OrderStore) private readonly store: OrderStore,
    @Inject(PaymentGateway) private readonly gateway: PaymentGateway,
  ) {}
  async checkout(userId: string, dto: CheckoutDto) {
    if (!this.gateway.configured)
      throw new ServiceUnavailableException(
        'Le paiement Stripe en mode test doit être configuré par le gestionnaire de la boutique.',
      );
    const attempt = await this.store.reserve(
      userId,
      dto.addressId,
      dto.idempotencyKey,
      new Date(Date.now() + 31 * 60000),
    );
    if (attempt.status !== 'PENDING_PAYMENT')
      throw new ConflictException(
        'Cette tentative de commande est déjà terminée',
      );
    if (attempt.payment?.stripeSessionId && attempt.payment.checkoutUrl)
      return { orderId: attempt.id, url: attempt.payment.checkoutUrl };
    try {
      const session = await this.gateway.createCheckout({
        orderId: attempt.id,
        orderNumber: attempt.orderNumber,
        amountCents: attempt.totalCents,
        customerEmail: attempt.customerEmail,
        expiresAt: attempt.expiresAt,
      });
      await this.store.attachSession(attempt.id, session);
      if (!session.url) throw new PaymentGatewayError(false);
      return { orderId: attempt.id, url: session.url };
    } catch (error) {
      if (error instanceof PaymentGatewayError && error.definitive)
        await this.store.cancelAttempt(attempt.id);
      this.logger.warn(
        JSON.stringify({
          code: 'CHECKOUT_PROVIDER_FAILURE',
          orderId: attempt.id,
          ambiguous: !(
            error instanceof PaymentGatewayError && error.definitive
          ),
        }),
      );
      throw new ServiceUnavailableException(
        'La session de paiement est indisponible. Réessayez avec la même tentative ; votre commande reste consultable.',
      );
    }
  }
  webhook(rawBody: Buffer, signature: string) {
    return this.store.processEvent(
      this.gateway.verifyEvent(rawBody, signature),
    );
  }
  list(userId: string | null) {
    return this.store.list(userId);
  }
  get(id: string, userId: string | null) {
    return this.store.get(id, userId);
  }
  advance(
    id: string,
    status: 'PREPARING' | 'SHIPPED' | 'DELIVERED',
    actorId: string,
  ) {
    return this.store.advance(id, status, actorId);
  }
  @Cron('0 * * * * *')
  async reconcileExpired() {
    if (!this.gateway.configured) return;
    for (const attempt of await this.store.unsettledAttempts()) {
      // Stripe retains idempotency keys for at least 24h. Older unknown attempts require an operator.
      if (Date.now() - attempt.expiresAt.getTime() > 23 * 60 * 60000) {
        this.logger.error(
          JSON.stringify({
            code: 'AMBIGUOUS_PAYMENT_MANUAL_RECONCILIATION',
            orderId: attempt.id,
          }),
        );
        continue;
      }
      try {
        const session = await this.gateway.createCheckout({
          orderId: attempt.id,
          orderNumber: attempt.orderNumber,
          amountCents: attempt.totalCents,
          customerEmail: attempt.customerEmail,
          expiresAt: attempt.expiresAt,
        });
        await this.store.attachSession(attempt.id, session);
        if (session.paymentStatus === 'paid' || session.status === 'expired')
          await this.store.processEvent({
            id:
              'reconcile_' +
              session.id +
              '_' +
              (session.paymentStatus === 'paid' ? 'paid' : 'expired'),
            type:
              session.paymentStatus === 'paid'
                ? 'checkout.session.completed'
                : 'checkout.session.expired',
            session,
          });
      } catch (error) {
        if (error instanceof PaymentGatewayError && error.definitive)
          await this.store.cancelAttempt(attempt.id);
        else
          this.logger.warn(
            JSON.stringify({
              code: 'AMBIGUOUS_PAYMENT_RETRY',
              orderId: attempt.id,
            }),
          );
      }
    }
    for (const payment of await this.store.expiredSessions()) {
      try {
        const session = await this.gateway.retrieveSession(payment.sessionId);
        // The provider's current state is verified before any reservation is released.
        if (session.paymentStatus === 'paid' || session.status === 'expired')
          await this.store.processEvent({
            id:
              'reconcile_' +
              session.id +
              '_' +
              (session.paymentStatus === 'paid' ? 'paid' : 'expired'),
            type:
              session.paymentStatus === 'paid'
                ? 'checkout.session.completed'
                : 'checkout.session.expired',
            session,
          });
      } catch {
        this.logger.warn(
          JSON.stringify({
            code: 'PAYMENT_RECONCILIATION_RETRY',
            orderId: payment.orderId,
          }),
        );
      }
    }
  }
}
