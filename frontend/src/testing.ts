import { signal } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { registerLocaleData } from '@angular/common';
import localeFr from '@angular/common/locales/fr';
import { vi } from 'vitest';
import { Api } from './app/core/services/api';
import { Auth } from './app/core/services/auth';
import { Product, User } from './app/core/models/models';

registerLocaleData(localeFr);
export const sampleUser: User = {
  id: 'user-1',
  email: 'camille@aura.local',
  firstName: 'Camille',
  lastName: 'Martin',
  role: 'CUSTOMER',
};
export const sampleProduct: Product = {
  id: 'product-1',
  slug: 'bague-eclat',
  name: 'Bague Éclat',
  description: 'Une pièce lumineuse.',
  material: 'Or',
  category: { id: 'cat-1', name: 'Bagues', slug: 'bagues' },
  images: [{ url: '/images/product-1.svg', altText: 'Bague Éclat' }],
  priceCents: 8500,
  isActive: true,
  variants: [
    {
      id: 'variant-1',
      sku: 'AURA-01',
      size: '52',
      finish: 'Or',
      priceCents: 8500,
      stockOnHand: 3,
      stockReserved: 1,
      availableStock: 2,
      isActive: true,
    },
  ],
};
export function testDoubles() {
  const auth = {
    user: signal<User | null>(null),
    accessToken: signal<string | null>(null),
    isAdmin: vi.fn(() => false),
    initialize: vi.fn(async () => undefined),
    refresh: vi.fn(async () => false),
    login: vi.fn(async () => undefined),
    register: vi.fn(async () => undefined),
    logout: vi.fn(async () => undefined),
    clear: vi.fn(),
  };
  const api = {
    base: '/api/v1',
    get: vi.fn(async (path: string) => {
      if (path === '/products') return { items: [], total: 0, page: 1, limit: 12, totalPages: 0 };
      if (path.startsWith('/products/')) return sampleProduct;
      if (path === '/shop/config')
        return { shippingFeeCents: 590, freeShippingThresholdCents: 12000 };
      if (path === '/cart')
        return { id: 'cart-1', items: [], subtotalCents: 0, shippingCents: 0, totalCents: 0 };
      if (path.startsWith('/orders/') || path.startsWith('/admin/orders/')) return null;
      return [];
    }),
    post: vi.fn(async () => ({})),
    patch: vi.fn(async () => ({})),
    delete: vi.fn(async () => ({})),
  };
  return {
    auth,
    api,
    providers: [
      provideRouter([]),
      provideHttpClient(),
      provideHttpClientTesting(),
      { provide: Auth, useValue: auth },
      { provide: Api, useValue: api },
    ],
  };
}
