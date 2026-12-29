import { beforeEach, describe, expect, it, vi } from 'vitest';
import { OrdersService } from './orders.service.js';
import {
  OrderStore,
  type CheckoutAttempt,
} from '../../application/order-store.js';
import {
  PaymentGateway,
  PaymentGatewayError,
  type CheckoutSession,
} from '../../application/payment-gateway.js';

describe('Réconciliation des paiements incertains', () => {
  const attempt: CheckoutAttempt = {
    id: 'order-1',
    orderNumber: 'AURA-TEST',
    totalCents: 10000,
    status: 'PENDING_PAYMENT',
    customerEmail: 'test@example.local',
    expiresAt: new Date(Date.now() + 31 * 60000),
    payment: null,
  };
  const session: CheckoutSession = {
    id: 'cs_test_1',
    orderId: attempt.id,
    amountCents: attempt.totalCents,
    currency: 'eur',
    paymentStatus: 'unpaid',
    status: 'open',
    url: 'https://checkout.stripe.com/test',
    paymentIntentId: null,
  };
  const store = {
    unsettledAttempts: vi.fn(),
    expiredSessions: vi.fn(),
    attachSession: vi.fn(),
    cancelAttempt: vi.fn(),
    processEvent: vi.fn(),
  };
  const gateway = {
    configured: true,
    createCheckout: vi.fn(),
    retrieveSession: vi.fn(),
  };
  let service: OrdersService;

  beforeEach(() => {
    vi.resetAllMocks();
    store.unsettledAttempts.mockResolvedValue([]);
    store.expiredSessions.mockResolvedValue([]);
    gateway.createCheckout.mockResolvedValue(session);
    service = new OrdersService(
      store as unknown as OrderStore,
      gateway as unknown as PaymentGateway,
    );
  });

  it('reprend la création avec les mêmes identifiants, montants et expiration persistés', async () => {
    store.unsettledAttempts.mockResolvedValue([attempt]);
    await service.reconcileExpired();
    expect(gateway.createCheckout).toHaveBeenCalledWith({
      orderId: attempt.id,
      orderNumber: attempt.orderNumber,
      amountCents: attempt.totalCents,
      customerEmail: attempt.customerEmail,
      expiresAt: attempt.expiresAt,
    });
    expect(store.attachSession).toHaveBeenCalledWith(attempt.id, session);
    expect(store.cancelAttempt).not.toHaveBeenCalled();
  });

  it('conserve le stock réservé lorsque le prestataire reste injoignable', async () => {
    store.unsettledAttempts.mockResolvedValue([attempt]);
    gateway.createCheckout.mockRejectedValue(new PaymentGatewayError(false));
    await service.reconcileExpired();
    expect(store.cancelAttempt).not.toHaveBeenCalled();
    expect(store.processEvent).not.toHaveBeenCalled();
  });

  it('compense uniquement un refus définitif du prestataire', async () => {
    store.unsettledAttempts.mockResolvedValue([attempt]);
    gateway.createCheckout.mockRejectedValue(new PaymentGatewayError(true));
    await service.reconcileExpired();
    expect(store.cancelAttempt).toHaveBeenCalledWith(attempt.id);
  });

  it('ne recrée ni ne libère une tentative inconnue après la fenêtre d’idempotence', async () => {
    store.unsettledAttempts.mockResolvedValue([
      { ...attempt, expiresAt: new Date(Date.now() - 25 * 60 * 60000) },
    ]);
    await service.reconcileExpired();
    expect(gateway.createCheckout).not.toHaveBeenCalled();
    expect(store.cancelAttempt).not.toHaveBeenCalled();
  });

  it('rattrape un paiement confirmé avant de traiter l’expiration locale', async () => {
    const paid = { ...session, paymentStatus: 'paid', status: 'complete' };
    store.expiredSessions.mockResolvedValue([
      { orderId: attempt.id, sessionId: session.id },
    ]);
    gateway.retrieveSession.mockResolvedValue(paid);
    await service.reconcileExpired();
    expect(store.processEvent).toHaveBeenCalledWith({
      id: 'reconcile_' + session.id + '_paid',
      type: 'checkout.session.completed',
      session: paid,
    });
    expect(store.cancelAttempt).not.toHaveBeenCalled();
  });

  it('ne libère aucun stock si la vérification d’une session expirée échoue', async () => {
    store.expiredSessions.mockResolvedValue([
      { orderId: attempt.id, sessionId: session.id },
    ]);
    gateway.retrieveSession.mockRejectedValue(new Error('network unavailable'));
    await service.reconcileExpired();
    expect(store.processEvent).not.toHaveBeenCalled();
    expect(store.cancelAttempt).not.toHaveBeenCalled();
  });
});
