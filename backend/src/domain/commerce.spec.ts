import { describe, expect, it } from 'vitest';
import {
  assertQuantity,
  assertTransition,
  availableStock,
  calculateTotals,
  DomainError,
  validatePayment,
} from './commerce.js';

describe('montants TTC en centimes', () => {
  it('calcule un sous-total et extrait la TVA déjà incluse', () => {
    expect(
      calculateTotals([{ priceCents: 6000, quantity: 2 }], 600, 15000),
    ).toEqual({
      subtotalCents: 12000,
      shippingCents: 600,
      taxCents: 2100,
      totalCents: 12600,
    });
  });
  it('offre la livraison dès le seuil configuré', () => {
    expect(
      calculateTotals([{ priceCents: 7500, quantity: 2 }], 600, 15000)
        .shippingCents,
    ).toBe(0);
    expect(
      calculateTotals([{ priceCents: 14999, quantity: 1 }], 600, 15000)
        .shippingCents,
    ).toBe(600);
  });
  it('ne facture aucune livraison pour un panier vide', () => {
    expect(calculateTotals([], 600, 15000)).toEqual({
      subtotalCents: 0,
      shippingCents: 0,
      taxCents: 0,
      totalCents: 0,
    });
  });
  it.each([
    -1,
    1.5,
    Number.NaN,
    Number.POSITIVE_INFINITY,
    Number.MAX_SAFE_INTEGER + 1,
  ])('rejette un prix non monétaire : %s', (priceCents) => {
    expect(() =>
      calculateTotals([{ priceCents, quantity: 1 }], 600, 15000),
    ).toThrow(DomainError);
  });
  it('refuse un débordement des entiers fiables', () => {
    expect(() =>
      calculateTotals(
        [{ priceCents: Number.MAX_SAFE_INTEGER, quantity: 2 }],
        600,
        15000,
      ),
    ).toThrow(DomainError);
  });
  it.each([0, -1, 0.5, Number.NaN])(
    'refuse une quantité de ligne invalide : %s',
    (quantity) => {
      expect(() =>
        calculateTotals([{ priceCents: 100, quantity }], 0, 0),
      ).toThrow(DomainError);
    },
  );
  it('valide également les frais et le seuil', () => {
    expect(() => calculateTotals([], -1, 100)).toThrow(DomainError);
    expect(() => calculateTotals([], 0, 1.2)).toThrow(DomainError);
  });
});

describe('quantités et stock vendable', () => {
  it('soustrait le stock réservé du physique', () => {
    expect(availableStock(5, 2)).toBe(3);
    expect(availableStock(5, 5)).toBe(0);
  });
  it.each([
    [2, 3],
    [-1, 0],
    [1, -1],
    [1.5, 0],
    [Number.NaN, 0],
  ])('refuse le stock incohérent %s/%s', (onHand, reserved) => {
    expect(() => availableStock(onHand, reserved)).toThrow(DomainError);
  });
  it('autorise les bornes du plafond configuré', () => {
    expect(() => assertQuantity(1)).not.toThrow();
    expect(() => assertQuantity(10)).not.toThrow();
    expect(() => assertQuantity(20, 20)).not.toThrow();
  });
  it.each([0, -1, 11, 1.1, Number.POSITIVE_INFINITY])(
    'refuse la quantité %s',
    (quantity) => {
      expect(() => assertQuantity(quantity)).toThrow(DomainError);
    },
  );
});

describe('cycle logistique', () => {
  it.each([
    ['PAID', 'PREPARING'],
    ['PREPARING', 'SHIPPED'],
    ['SHIPPED', 'DELIVERED'],
  ])('autorise %s vers %s', (from, to) => {
    expect(() => assertTransition(from, to)).not.toThrow();
  });
  it.each([
    ['PENDING_PAYMENT', 'PAID'],
    ['PENDING_PAYMENT', 'SHIPPED'],
    ['PAID', 'SHIPPED'],
    ['PREPARING', 'PAID'],
    ['DELIVERED', 'SHIPPED'],
    ['PAID', 'PAID'],
    ['CANCELLED', 'PREPARING'],
  ])('interdit %s vers %s', (from, to) => {
    expect(() => assertTransition(from, to)).toThrow(DomainError);
  });
});

describe('rapprochement d’un paiement vérifié', () => {
  const expected = {
    sessionId: 'cs_test_123',
    orderId: 'order-123',
    amountCents: 12000,
    currency: 'EUR',
  };
  it('accepte uniquement le paiement rapproché et payé en EUR', () => {
    expect(() =>
      validatePayment(
        { ...expected, currency: 'eur', paymentStatus: 'paid' },
        expected,
      ),
    ).not.toThrow();
  });
  it.each([
    { sessionId: 'cs_other' },
    { orderId: 'other-order' },
    { amountCents: 11999 },
    { currency: 'usd' },
    { paymentStatus: 'unpaid' },
    { paymentStatus: 'no_payment_required' },
  ])('refuse un écart de référence, de montant ou de statut : %j', (patch) => {
    expect(() =>
      validatePayment(
        { ...expected, paymentStatus: 'paid', ...patch },
        expected,
      ),
    ).toThrow(DomainError);
  });
  it('refuse un montant non entier et une référence attendue vide', () => {
    expect(() =>
      validatePayment(
        { ...expected, amountCents: 12.5, paymentStatus: 'paid' },
        expected,
      ),
    ).toThrow(DomainError);
    expect(() =>
      validatePayment(
        { ...expected, paymentStatus: 'paid' },
        { ...expected, sessionId: '' },
      ),
    ).toThrow(DomainError);
  });
});
