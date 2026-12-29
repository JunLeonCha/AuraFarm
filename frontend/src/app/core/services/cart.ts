import { Injectable, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { Api } from './api';
import { Auth } from './auth';
import { CartLine, Product, ServerCart, Variant, availableStock } from '../models/models';

const STORAGE_KEY = 'aura-guest-cart';
@Injectable({ providedIn: 'root' })
export class Cart {
  private readonly api = inject(Api);
  private readonly auth = inject(Auth);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  readonly items = signal<CartLine[]>([]);
  readonly notice = signal('');
  readonly count = computed(() => this.items().reduce((total, item) => total + item.quantity, 0));
  readonly subtotalCents = computed(() =>
    this.items().reduce((total, item) => total + item.quantity * item.variant.priceCents, 0),
  );
  readonly freeShippingThresholdCents = signal(12000);
  readonly shippingFeeCents = signal(590);
  readonly maxLineQuantity = signal(10);
  readonly shippingCents = computed(() =>
    this.count() === 0 || this.subtotalCents() >= this.freeShippingThresholdCents()
      ? 0
      : this.shippingFeeCents(),
  );
  readonly totalCents = computed(() => this.subtotalCents() + this.shippingCents());
  private mergeTask?: Promise<void>;
  async initialize(): Promise<void> {
    if (!this.auth.user()) this.items.set(this.readGuest());
    try {
      const config = await this.api.get<{
        shippingFeeCents: number;
        freeShippingThresholdCents: number;
        maxLineQuantity?: number;
      }>('/shop/config');
      this.shippingFeeCents.set(config.shippingFeeCents);
      this.freeShippingThresholdCents.set(config.freeShippingThresholdCents);
      this.maxLineQuantity.set(config.maxLineQuantity ?? 10);
    } catch {
      /* Display estimates until the server cart supplies shipping. */
    }
    if (this.auth.user()) await this.mergeGuest();
  }
  async mergeGuest(): Promise<void> {
    if (this.mergeTask) return this.mergeTask;
    this.mergeTask = (async () => {
      const guest = this.readGuest();
      const server = guest.length
        ? await this.api.post<ServerCart>('/cart/merge', {
            items: guest.map(({ variantId, quantity }) => ({ variantId, quantity })),
          })
        : await this.api.get<ServerCart>('/cart');
      this.apply(server);
      if (this.browser) localStorage.removeItem(STORAGE_KEY);
      if (guest.length)
        this.notice.set(
          'Votre panier a été retrouvé et fusionné avec votre compte. Les quantités ont été ajustées au stock disponible.',
        );
    })().finally(() => {
      this.mergeTask = undefined;
    });
    return this.mergeTask;
  }
  async refresh(): Promise<void> {
    if (this.auth.user()) this.apply(await this.api.get<ServerCart>('/cart'));
  }
  async add(product: Product, variant: Variant, quantity = 1): Promise<void> {
    const existing = this.items().find((item) => item.variantId === variant.id);
    this.validateQuantity((existing?.quantity ?? 0) + quantity, variant);
    if (this.auth.user())
      this.apply(
        await this.api.post<ServerCart>('/cart/items', { variantId: variant.id, quantity }),
      );
    else {
      this.items.update((items) =>
        existing
          ? items.map((item) =>
              item.variantId === variant.id
                ? { ...item, quantity: item.quantity + quantity }
                : item,
            )
          : [
              ...items,
              {
                id: variant.id,
                variantId: variant.id,
                quantity,
                variant: {
                  ...variant,
                  product: {
                    id: product.id,
                    slug: product.slug,
                    name: product.name,
                    images: product.images,
                  },
                },
              },
            ],
      );
      this.persist();
    }
    this.notice.set('Votre bijou a été ajouté au panier.');
  }
  async update(line: CartLine, quantity: number): Promise<void> {
    if (quantity < 1) return this.remove(line);
    this.validateQuantity(quantity, line.variant);
    if (this.auth.user())
      this.apply(await this.api.patch<ServerCart>('/cart/items/' + line.id, { quantity }));
    else {
      this.items.update((items) =>
        items.map((item) => (item.id === line.id ? { ...item, quantity } : item)),
      );
      this.persist();
    }
  }
  async remove(line: CartLine): Promise<void> {
    if (this.auth.user()) this.apply(await this.api.delete<ServerCart>('/cart/items/' + line.id));
    else {
      this.items.update((items) => items.filter((item) => item.id !== line.id));
      this.persist();
    }
  }
  async clear(): Promise<void> {
    for (const item of [...this.items()]) await this.remove(item);
  }
  reset(): void {
    this.items.set([]);
    if (this.browser) localStorage.removeItem(STORAGE_KEY);
  }
  private apply(cart: ServerCart): void {
    this.items.set(cart.items);
    if (cart.subtotalCents < this.freeShippingThresholdCents() && cart.shippingCents > 0)
      this.shippingFeeCents.set(cart.shippingCents);
  }
  private validateQuantity(quantity: number, variant: Variant): void {
    if (
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      quantity > Math.min(this.maxLineQuantity(), availableStock(variant))
    )
      throw new Error('Cette quantité n’est pas disponible. Veuillez ajuster votre panier.');
  }
  private persist(): void {
    if (this.browser) localStorage.setItem(STORAGE_KEY, JSON.stringify(this.items()));
  }
  private readGuest(): CartLine[] {
    if (!this.browser) return [];
    try {
      const entries: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
      return Array.isArray(entries)
        ? entries.filter(
            (item: CartLine) =>
              !!item?.variant?.product &&
              Number.isInteger(item.quantity) &&
              item.quantity > 0 &&
              item.quantity <= 99,
          )
        : [];
    } catch {
      return [];
    }
  }
}
