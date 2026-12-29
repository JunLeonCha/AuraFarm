import { checkoutAttemptKey, CheckoutAttemptStorage } from './checkout-attempt';

describe('Clé de tentative checkout', () => {
  let saved: string | null;
  let storage: CheckoutAttemptStorage;
  let next: number;
  beforeEach(() => {
    saved = null;
    next = 0;
    storage = {
      getItem: () => saved,
      setItem: (_key, value) => {
        saved = value;
      },
    };
  });
  const cart = [
    { variantId: 'v2', quantity: 1 },
    { variantId: 'v1', quantity: 2 },
  ];
  it('réutilise la clé après rechargement pour le même compte, panier et adresse', () => {
    const first = checkoutAttemptKey(storage, 'u1', 'a1', cart, () => String(++next));
    const retry = checkoutAttemptKey(storage, 'u1', 'a1', [...cart].reverse(), () =>
      String(++next),
    );
    expect(first).toBe(retry);
    expect(next).toBe(1);
  });
  it('crée une nouvelle clé si les quantités ou l’adresse changent', () => {
    const first = checkoutAttemptKey(storage, 'u1', 'a1', cart, () => String(++next));
    const changed = checkoutAttemptKey(
      storage,
      'u1',
      'a1',
      [{ variantId: 'v2', quantity: 2 }],
      () => String(++next),
    );
    const address = checkoutAttemptKey(
      storage,
      'u1',
      'a2',
      [{ variantId: 'v2', quantity: 2 }],
      () => String(++next),
    );
    expect(first).not.toBe(changed);
    expect(address).not.toBe(changed);
  });
  it('ne partage pas une tentative entre deux comptes', () => {
    const one = checkoutAttemptKey(storage, 'u1', 'a1', cart, () => String(++next));
    const two = checkoutAttemptKey(storage, 'u2', 'a1', cart, () => String(++next));
    expect(one).not.toBe(two);
  });
});
