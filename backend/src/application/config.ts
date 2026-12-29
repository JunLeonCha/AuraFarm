import { config } from 'dotenv';
import { resolve } from 'node:path';
config({
  path: [resolve(process.cwd(), '.env'), resolve(process.cwd(), '../.env')],
});

export function validateEnvironment(): void {
  if (!process.env.DATABASE_URL?.startsWith('postgresql://'))
    throw new Error('DATABASE_URL PostgreSQL obligatoire');
  if ((process.env.JWT_ACCESS_SECRET?.length ?? 0) < 32)
    throw new Error('JWT_ACCESS_SECRET doit contenir au moins 32 caractères');
  if (
    process.env.STRIPE_SECRET_KEY &&
    !process.env.STRIPE_SECRET_KEY.startsWith('sk_test_')
  )
    throw new Error('Seules les clés Stripe test sont autorisées');
  for (const name of [
    'SHIPPING_FEE_CENTS',
    'FREE_SHIPPING_THRESHOLD_CENTS',
    'MAX_LINE_QUANTITY',
  ]) {
    if (
      process.env[name] !== undefined &&
      (!/^\d+$/.test(process.env[name]!) ||
        Number(process.env[name]) > 100000000)
    )
      throw new Error(`${name} doit être un entier positif`);
  }
  if (settings.maxLineQuantity < 1)
    throw new Error('MAX_LINE_QUANTITY doit être supérieur à zéro');
  for (const origin of [settings.webOrigin, settings.appUrl]) {
    const parsed = new URL(origin);
    if (
      !['http:', 'https:'].includes(parsed.protocol) ||
      parsed.username ||
      parsed.password ||
      parsed.origin !== origin
    )
      throw new Error(
        'Les URL publiques doivent être des origines HTTP(S) absolues sans chemin',
      );
    if (process.env.NODE_ENV === 'production' && parsed.protocol !== 'https:')
      throw new Error('HTTPS est obligatoire pour les origines en production');
  }
  if (
    process.env.NODE_ENV === 'production' &&
    /CHANGE|REPLACE|dev.only|development/i.test(process.env.JWT_ACCESS_SECRET!)
  )
    throw new Error(
      'Les secrets de démonstration sont interdits en production',
    );
}
export const settings = {
  get webOrigin() {
    return process.env.WEB_ORIGIN ?? 'http://localhost:4200';
  },
  get appUrl() {
    return process.env.PUBLIC_APP_URL ?? this.webOrigin;
  },
  get shippingFeeCents() {
    return Number(process.env.SHIPPING_FEE_CENTS ?? 590);
  },
  get freeShippingThresholdCents() {
    return Number(process.env.FREE_SHIPPING_THRESHOLD_CENTS ?? 15000);
  },
  get maxLineQuantity() {
    return Number(process.env.MAX_LINE_QUANTITY ?? 10);
  },
};
