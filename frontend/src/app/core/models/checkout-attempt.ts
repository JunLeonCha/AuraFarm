export interface CheckoutAttemptStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}
export interface CheckoutAttemptLine {
  variantId: string;
  quantity: number;
}
const STORAGE_KEY = 'aura-checkout-attempt';

/** Clé non secrète conservée dans l’onglet pour reprendre une tentative ambiguë. */
export function checkoutAttemptKey(
  storage: CheckoutAttemptStorage,
  userId: string,
  addressId: string,
  items: CheckoutAttemptLine[],
  createKey: () => string = () => crypto.randomUUID(),
): string {
  const fingerprint = JSON.stringify({
    userId,
    addressId,
    items: items
      .map(({ variantId, quantity }) => ({ variantId, quantity }))
      .sort((a, b) => a.variantId.localeCompare(b.variantId)),
  });
  try {
    const previous: unknown = JSON.parse(storage.getItem(STORAGE_KEY) ?? 'null');
    if (
      previous &&
      typeof previous === 'object' &&
      'fingerprint' in previous &&
      'key' in previous &&
      previous.fingerprint === fingerprint &&
      typeof previous.key === 'string'
    )
      return previous.key;
  } catch {
    /* Une entrée locale corrompue crée une nouvelle tentative. */
  }
  const key = createKey();
  storage.setItem(STORAGE_KEY, JSON.stringify({ fingerprint, key }));
  return key;
}
