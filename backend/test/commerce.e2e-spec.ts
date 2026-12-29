import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import Stripe from 'stripe';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/bootstrap.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { PaymentsService } from '../src/modules/payments/payments.service.js';
import {
  PaymentGateway,
  PaymentGatewayError,
  type CheckoutRequest,
  type CheckoutSession,
  type PaymentEvent,
} from '../src/application/payment-gateway.js';

/** Seul l'appel réseau Stripe est remplacé ; signatures, HTTP et PostgreSQL sont réels. */
class SignedTestGateway extends PaymentGateway {
  readonly sessions = new Map<string, CheckoutSession>();
  readonly checkoutRequests: CheckoutRequest[] = [];
  readonly secret = 'whsec_aura_integration_test_only';
  readonly stripe = new Stripe('sk_test_aura_integration_test_only');
  readonly verifier = new PaymentsService();
  failNext = false;
  ambiguousNext = false;
  get configured() {
    return true;
  }

  async createCheckout(input: CheckoutRequest): Promise<CheckoutSession> {
    this.checkoutRequests.push(input);
    if (this.failNext) {
      this.failNext = false;
      throw new PaymentGatewayError(true);
    }
    const id = `cs_test_${input.orderId.replaceAll('-', '')}`;
    const session: CheckoutSession = this.sessions.get(id) ?? {
      id,
      orderId: input.orderId,
      amountCents: input.amountCents,
      url: `https://checkout.stripe.com/c/pay/${id}`,
      currency: 'eur',
      paymentStatus: 'unpaid',
      status: 'open',
      paymentIntentId: null,
    };
    this.sessions.set(id, session);
    if (this.ambiguousNext) {
      this.ambiguousNext = false;
      throw new PaymentGatewayError(false);
    }
    return session;
  }
  async retrieveSession(id: string): Promise<CheckoutSession> {
    const session = this.sessions.get(id);
    if (!session) throw new Error('Session de test absente');
    return session;
  }
  verifyEvent(rawBody: Buffer, signature: string): PaymentEvent {
    return this.verifier.verifyEvent(rawBody, signature);
  }
}

interface Customer {
  id: string;
  token: string;
  email: string;
  cookie: string;
  addressId: string;
}

describe.sequential('recette HTTP + PostgreSQL + webhooks signés', () => {
  let app: INestApplication;
  let db: PrismaService;
  const gateway = new SignedTestGateway();
  const suffix = randomUUID().slice(0, 8);
  const userIds: string[] = [];
  const productIds: string[] = [];
  let categoryId: string;
  let admin: Customer;
  let alice: Customer;
  let bob: Customer;
  let product: {
    id: string;
    slug: string;
    variants: { id: string; sku: string; priceCents: number }[];
  };
  let paidOrderId: string;
  let pendingOrderId: string;
  let paidSession: CheckoutSession;
  const password = 'IntegrationAura2026!';
  const origin = 'http://localhost:4200';
  const api = () => request(app.getHttpServer());
  const auth = (token: string) => ({
    Authorization: `Bearer ${token}`,
    Origin: origin,
  });

  async function register(label: string): Promise<Customer> {
    const email = `${label}-${suffix}@integration.aura.local`;
    const result = await api()
      .post('/api/v1/auth/register')
      .set('Origin', origin)
      .send({
        email,
        password,
        firstName: label,
        lastName: 'Integration',
      })
      .expect(201);
    userIds.push(result.body.user.id);
    const rawCookies = result.headers['set-cookie'] as unknown as string[];
    return {
      id: result.body.user.id,
      token: result.body.accessToken,
      email,
      cookie:
        rawCookies?.map((cookie) => cookie.split(';')[0]).join('; ') ?? '',
      addressId: '',
    };
  }

  async function address(customer: Customer): Promise<void> {
    const result = await api()
      .post('/api/v1/me/addresses')
      .set(auth(customer.token))
      .send({
        firstName: 'Camille',
        lastName: 'Test',
        line1: '10 rue des Tests',
        postalCode: '75001',
        city: 'Paris',
        countryCode: 'FR',
        isDefault: true,
      })
      .expect((response) => {
        if (response.status !== 201)
          throw new Error(
            `Adresse HTTP ${response.status}: ${JSON.stringify(response.body)}`,
          );
      });
    customer.addressId = result.body.id;
  }

  async function createProduct(stock: number, tag: string) {
    const result = await api()
      .post('/api/v1/admin/products')
      .set(auth(admin.token))
      .send({
        name: `Bague recette ${tag}`,
        slug: `recette-${tag}-${suffix}`,
        categoryId,
        description:
          'Une création fictive exclusivement destinée à la recette automatisée.',
        material: 'Or recyclé',
        isActive: true,
        images: [
          {
            url: '/images/product-1.svg',
            altText: 'Bague de recette automatisée',
          },
        ],
        variants: [
          {
            sku: `TEST-${tag}-${suffix}`,
            size: '52',
            finish: 'Or',
            priceCents: 7500,
            stockOnHand: stock,
            isActive: true,
          },
        ],
      })
      .expect(201);
    productIds.push(result.body.id);
    return result.body as typeof product;
  }

  async function clearCart(customer: Customer) {
    const cart = await api()
      .get('/api/v1/cart')
      .set(auth(customer.token))
      .expect(200);
    for (const item of cart.body.items)
      await api()
        .delete(`/api/v1/cart/items/${item.id}`)
        .set(auth(customer.token))
        .expect((res) => {
          expect([200, 204]).toContain(res.status);
        });
  }

  async function checkout(
    customer: Customer,
    variantId: string,
    key = randomUUID(),
  ) {
    await clearCart(customer);
    await api()
      .post('/api/v1/cart/items')
      .set(auth(customer.token))
      .send({ variantId, quantity: 1 })
      .expect(201);
    return api()
      .post('/api/v1/checkout/sessions')
      .set(auth(customer.token))
      .send({ addressId: customer.addressId, idempotencyKey: key });
  }

  function webhook(
    session: CheckoutSession,
    type = 'checkout.session.completed',
    eventId = `evt_${randomUUID()}`,
  ) {
    const payload = JSON.stringify({
      id: eventId,
      object: 'event',
      type,
      livemode: false,
      created: Math.floor(Date.now() / 1000),
      data: {
        object: {
          object: 'checkout.session',
          id: session.id,
          url: session.url,
          metadata: { orderId: session.orderId },
          client_reference_id: session.orderId,
          amount_total: session.amountCents,
          currency: session.currency,
          payment_status: session.paymentStatus,
          status: session.status,
          payment_intent: session.paymentIntentId,
        },
      },
    });
    const signature = gateway.stripe.webhooks.generateTestHeaderString({
      payload,
      secret: gateway.secret,
    });
    return api()
      .post('/api/v1/webhooks/stripe')
      .set('Content-Type', 'application/json')
      .set('stripe-signature', signature)
      .send(payload);
  }

  beforeAll(async () => {
    process.env.JWT_ACCESS_SECRET ||=
      'aura-integration-secret-with-at-least-32-characters';
    process.env.WEB_ORIGIN = origin;
    process.env.STRIPE_WEBHOOK_SECRET = gateway.secret;
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PaymentGateway)
      .useValue(gateway)
      .compile();
    app = module.createNestApplication({ rawBody: true });
    configureApp(app);
    await app.init();
    db = app.get(PrismaService);
    admin = await register('admin');
    await db.user.update({ where: { id: admin.id }, data: { role: 'ADMIN' } });
    const login = await api()
      .post('/api/v1/auth/login')
      .set('Origin', origin)
      .send({ email: admin.email, password })
      .expect(200);
    admin.token = login.body.accessToken;
    alice = await register('alice');
    bob = await register('bob');
    await address(alice);
    await address(bob);
    const category = await api()
      .post('/api/v1/admin/categories')
      .set(auth(admin.token))
      .send({
        name: `Recette ${suffix}`,
        slug: `recette-${suffix}`,
        isActive: true,
      })
      .expect(201);
    categoryId = category.body.id;
    product = await createProduct(20, 'principal');
  }, 60_000);

  afterAll(async () => {
    // Ne supprimer que les fixtures de cette exécution, jamais le catalogue ni les comptes de démonstration.
    if (db) {
      const orders = await db.order.findMany({
        where: { userId: { in: userIds } },
        select: { id: true },
      });
      const orderIds = orders.map((order) => order.id);
      await db.$transaction(async (tx) => {
        // Les FK réelles restent vérifiées ; chaque fixture est retirée dans l'ordre de dépendance.
        await tx.stripeEvent.deleteMany({
          where: {
            stripeEventId: { startsWith: `evt_` },
            orderId: { in: orderIds },
          },
        });
        await tx.stockReservation.deleteMany({
          where: { orderId: { in: orderIds } },
        });
        await tx.orderStatusHistory.deleteMany({
          where: { orderId: { in: orderIds } },
        });
        await tx.payment.deleteMany({ where: { orderId: { in: orderIds } } });
        await tx.orderItem.deleteMany({ where: { orderId: { in: orderIds } } });
        await tx.order.deleteMany({ where: { id: { in: orderIds } } });
        await tx.cartItem.deleteMany({
          where: { cart: { userId: { in: userIds } } },
        });
        await tx.cart.deleteMany({ where: { userId: { in: userIds } } });
        await tx.refreshToken.deleteMany({
          where: { userId: { in: userIds } },
        });
        await tx.address.deleteMany({ where: { userId: { in: userIds } } });
        await tx.user.deleteMany({ where: { id: { in: userIds } } });
        await tx.inventoryAdjustment.deleteMany({
          where: { variant: { productId: { in: productIds } } },
        });
        await tx.productVariant.deleteMany({
          where: { productId: { in: productIds } },
        });
        await tx.productImage.deleteMany({
          where: { productId: { in: productIds } },
        });
        await tx.product.deleteMany({ where: { id: { in: productIds } } });
        if (categoryId)
          await tx.category.deleteMany({ where: { id: categoryId } });
      });
    }
    if (app) await app.close();
  }, 30_000);

  it('T-01 : catalogue paginé, variante et prix officiels', async () => {
    const list = await api()
      .get(`/api/v1/products?category=recette-${suffix}&limit=1&page=1`)
      .expect(200);
    expect(list.body.items).toHaveLength(1);
    expect(list.body.total).toBe(1);
    const detail = await api()
      .get(`/api/v1/products/${product.slug}`)
      .expect(200);
    expect(detail.body.variants[0]).toMatchObject({
      priceCents: 7500,
      availableStock: 20,
    });
    await api().get('/api/v1/products/aucun-bijou-inexistant').expect(404);
  });

  it('les contraintes PostgreSQL empêchent un stock négatif ou une réservation supérieure au physique', async () => {
    const id = product.variants[0]!.id;
    await expect(
      db.productVariant.update({ where: { id }, data: { stockOnHand: -1 } }),
    ).rejects.toThrow();
    await expect(
      db.productVariant.update({ where: { id }, data: { stockReserved: 21 } }),
    ).rejects.toThrow();
    const unchanged = await db.productVariant.findUniqueOrThrow({
      where: { id },
    });
    expect(unchanged.stockOnHand).toBe(20);
    expect(unchanged.stockReserved).toBe(0);
  });

  it('T-10/T-14 : refuse propriété inconnue, mauvais types et escalade de rôle', async () => {
    await api()
      .post('/api/v1/auth/register')
      .send({
        email: `hack-${suffix}@test.local`,
        password,
        firstName: 'Test',
        lastName: 'Test',
        role: 'ADMIN',
      })
      .expect(400);
    await api()
      .post('/api/v1/cart/items')
      .set(auth(alice.token))
      .send({ variantId: product.variants[0]!.id, quantity: 1, priceCents: 1 })
      .expect(400);
    await api()
      .post('/api/v1/cart/items')
      .set(auth(alice.token))
      .send({ variantId: product.variants[0]!.id, quantity: 0.5 })
      .expect(400);
    await api().get('/api/v1/products?limit=500').expect(400);
    await api()
      .get('/api/v1/admin/products')
      .set(auth(alice.token))
      .expect(403);
    await api().get('/api/v1/cart').expect(401);
  });

  it('authentification : erreur générique et secrets absents du profil', async () => {
    await api()
      .post('/api/v1/auth/login')
      .send({ email: alice.email, password: 'MauvaisMotDePasse1!' })
      .expect(401);
    const profile = await api()
      .get('/api/v1/auth/me')
      .set(auth(alice.token))
      .expect(200);
    expect(profile.body.passwordHash).toBeUndefined();
    expect(profile.body.role).toBe('CUSTOMER');
  });

  it('isole les adresses par propriétaire', async () => {
    await api()
      .patch(`/api/v1/me/addresses/${alice.addressId}`)
      .set(auth(bob.token))
      .send({
        firstName: 'Autre',
        lastName: 'Client',
        line1: '20 rue du Test',
        postalCode: '69001',
        city: 'Lyon',
        countryCode: 'FR',
      })
      .expect(404);
    const result = await api()
      .get('/api/v1/me/addresses')
      .set(auth(bob.token))
      .expect(200);
    expect(
      result.body.some((item: { id: string }) => item.id === alice.addressId),
    ).toBe(false);
  });

  it('T-02 : fusionne le panier invité en plafonnant au stock et au plafond par ligne', async () => {
    const variantId = product.variants[0]!.id;
    await api()
      .post('/api/v1/cart/items')
      .set(auth(alice.token))
      .send({ variantId, quantity: 2 })
      .expect(201);
    const merged = await api()
      .post('/api/v1/cart/merge')
      .set(auth(alice.token))
      .send({ items: [{ variantId, quantity: 9 }] })
      .expect(201);
    expect(
      merged.body.items.find(
        (item: { variantId: string }) => item.variantId === variantId,
      ).quantity,
    ).toBe(10);
    await clearCart(alice);
  });

  it('isole les lignes de panier par propriétaire', async () => {
    const added = await api()
      .post('/api/v1/cart/items')
      .set(auth(alice.token))
      .send({ variantId: product.variants[0]!.id, quantity: 1 })
      .expect(201);
    const cart = added.body.items
      ? added.body
      : (await api().get('/api/v1/cart').set(auth(alice.token)).expect(200))
          .body;
    const itemId = cart.items[0].id as string;
    await api()
      .patch(`/api/v1/cart/items/${itemId}`)
      .set(auth(bob.token))
      .send({ quantity: 2 })
      .expect(404);
    await api()
      .delete(`/api/v1/cart/items/${itemId}`)
      .set(auth(bob.token))
      .expect(404);
    await clearCart(alice);
  });

  it('T-03/T-04 : une seule réservation gagne pour la dernière unité', async () => {
    const rare = await createProduct(1, 'derniere-unite');
    for (const customer of [alice, bob]) {
      await clearCart(customer);
      await api()
        .post('/api/v1/cart/items')
        .set(auth(customer.token))
        .send({ variantId: rare.variants[0]!.id, quantity: 1 })
        .expect(201);
    }
    const results = await Promise.all(
      [alice, bob].map((customer) =>
        api().post('/api/v1/checkout/sessions').set(auth(customer.token)).send({
          addressId: customer.addressId,
          idempotencyKey: randomUUID(),
        }),
      ),
    );
    expect(
      results
        .map((result) => result.status)
        .sort((left, right) => left - right),
    ).toEqual([201, 409]);
    const variant = await db.productVariant.findUniqueOrThrow({
      where: { id: rare.variants[0]!.id },
    });
    expect(variant.stockOnHand).toBe(1);
    expect(variant.stockReserved).toBe(1);
    await api()
      .patch(`/api/v1/admin/inventory/${rare.variants[0]!.id}`)
      .set(auth(admin.token))
      .send({
        stockOnHand: 0,
        reason: 'Correction incompatible avec la réservation',
      })
      .expect(409);
    await clearCart(alice);
    await clearCart(bob);
  });

  it('une variante épuisée reste consultable mais ne peut pas être ajoutée au panier', async () => {
    const unavailable = await createProduct(0, 'rupture');
    const detail = await api()
      .get(`/api/v1/products/${unavailable.slug}`)
      .expect(200);
    expect(detail.body.variants[0].availableStock).toBe(0);
    await api()
      .post('/api/v1/cart/items')
      .set(auth(alice.token))
      .send({ variantId: unavailable.variants[0]!.id, quantity: 1 })
      .expect(409);
  });

  it('création de commande : snapshot et tentative de checkout idempotente', async () => {
    const key = randomUUID();
    const first = await checkout(alice, product.variants[0]!.id, key);
    expect(first.status).toBe(201);
    pendingOrderId = first.body.orderId;
    const retry = await api()
      .post('/api/v1/checkout/sessions')
      .set(auth(alice.token))
      .send({ addressId: alice.addressId, idempotencyKey: key })
      .expect(201);
    expect(retry.body.orderId).toBe(pendingOrderId);
    expect(retry.body.url).toBe(first.body.url);
    const detail = await api()
      .get(`/api/v1/orders/${pendingOrderId}`)
      .set(auth(alice.token))
      .expect(200);
    expect(detail.body.status).toBe('PENDING_PAYMENT');
    expect(detail.body.items[0]).toMatchObject({
      quantity: 1,
      unitPriceCents: 7500,
      totalCents: 7500,
    });
    expect(detail.body.addressSnapshot.line1).toBe('10 rue des Tests');
    paidSession = [...gateway.sessions.values()].find(
      (session) => session.orderId === pendingOrderId,
    )!;
    expect(paidSession.amountCents).toBe(detail.body.totalCents);
  });

  it('T-07/T-09/T-12 : retour navigateur sans preuve, IDOR et expédition impayée refusés', async () => {
    await api()
      .get(`/api/v1/orders/${pendingOrderId}`)
      .set(auth(bob.token))
      .expect(404);
    await api()
      .patch(`/api/v1/admin/orders/${pendingOrderId}/status`)
      .set(auth(admin.token))
      .send({ status: 'SHIPPED' })
      .expect(409);
    const detail = await api()
      .get(`/api/v1/orders/${pendingOrderId}`)
      .set(auth(alice.token))
      .expect(200);
    expect(detail.body.status).toBe('PENDING_PAYMENT');
    await api()
      .post('/api/v1/webhooks/stripe')
      .set('stripe-signature', 'invalide')
      .send({ id: 'evt_forge' })
      .expect(400);
    expect(
      (await db.order.findUniqueOrThrow({ where: { id: pendingOrderId } }))
        .status,
    ).toBe('PENDING_PAYMENT');
  });

  it('refuse le paiement signé avec un mauvais montant', async () => {
    const result = await webhook({
      ...paidSession,
      paymentStatus: 'paid',
      status: 'complete',
      amountCents: paidSession.amountCents - 1,
    });
    expect([400, 409, 422]).toContain(result.status);
    expect(
      (await db.order.findUniqueOrThrow({ where: { id: pendingOrderId } }))
        .status,
    ).toBe('PENDING_PAYMENT');
  });

  it('une session complétée non payée ne suffit pas pour confirmer la commande', async () => {
    const result = await webhook({
      ...paidSession,
      paymentStatus: 'unpaid',
      status: 'complete',
    });
    expect([200, 201]).toContain(result.status);
    expect(
      (await db.order.findUniqueOrThrow({ where: { id: pendingOrderId } }))
        .status,
    ).toBe('PENDING_PAYMENT');
  });

  it('T-05/T-06 : traite un paiement signé exactement une fois, même avec deux événements', async () => {
    const before = await db.productVariant.findUniqueOrThrow({
      where: { id: product.variants[0]!.id },
    });
    const paid = {
      ...paidSession,
      paymentStatus: 'paid',
      status: 'complete',
      paymentIntentId: `pi_test_${suffix}`,
    };
    gateway.sessions.set(paid.id, paid);
    const eventId = `evt_paid_${suffix}`;
    await webhook(paid, 'checkout.session.completed', eventId).expect(201);
    await webhook(paid, 'checkout.session.completed', eventId).expect(201);
    await webhook(
      paid,
      'checkout.session.completed',
      `evt_second_${suffix}`,
    ).expect(201);
    const concurrent = await Promise.all([
      webhook(paid, 'checkout.session.completed', eventId),
      webhook(paid, 'checkout.session.completed', eventId),
    ]);
    expect(
      concurrent.every((result) => [200, 201].includes(result.status)),
    ).toBe(true);
    const after = await db.productVariant.findUniqueOrThrow({
      where: { id: product.variants[0]!.id },
    });
    expect(after.stockOnHand).toBe(before.stockOnHand - 1);
    expect(after.stockReserved).toBe(before.stockReserved - 1);
    const detail = await api()
      .get(`/api/v1/orders/${pendingOrderId}`)
      .set(auth(alice.token))
      .expect(200);
    expect(detail.body.status).toBe('PAID');
    paidOrderId = pendingOrderId;
  });

  it('T-13 : conserve les prix et adresses historiques après modification', async () => {
    await api()
      .patch(
        `/api/v1/admin/products/${product.id}/variants/${product.variants[0]!.id}`,
      )
      .set(auth(admin.token))
      .send({
        sku: product.variants[0]!.sku,
        size: '52',
        finish: 'Or',
        priceCents: 9900,
        stockOnHand: 19,
        isActive: true,
      })
      .expect(200);
    await api()
      .patch(`/api/v1/me/addresses/${alice.addressId}`)
      .set(auth(alice.token))
      .send({
        firstName: 'Camille',
        lastName: 'Test',
        line1: '99 nouvelle adresse',
        postalCode: '75002',
        city: 'Paris',
        countryCode: 'FR',
      })
      .expect(200);
    const detail = await api()
      .get(`/api/v1/orders/${paidOrderId}`)
      .set(auth(alice.token))
      .expect(200);
    expect(detail.body.items[0].unitPriceCents).toBe(7500);
    expect(detail.body.addressSnapshot.line1).toBe('10 rue des Tests');
  });

  it('T-11 : trace uniquement les transitions logistiques autorisées', async () => {
    for (const status of ['PREPARING', 'SHIPPED', 'DELIVERED']) {
      await api()
        .patch(`/api/v1/admin/orders/${paidOrderId}/status`)
        .set(auth(admin.token))
        .send({ status })
        .expect(200);
    }
    await api()
      .patch(`/api/v1/admin/orders/${paidOrderId}/status`)
      .set(auth(admin.token))
      .send({ status: 'PREPARING' })
      .expect(409);
    const detail = await api()
      .get(`/api/v1/admin/orders/${paidOrderId}`)
      .set(auth(admin.token))
      .expect(200);
    expect(detail.body.status).toBe('DELIVERED');
    expect(detail.body.statusHistory.length).toBeGreaterThanOrEqual(4);
  });

  it('T-08 : libère une réservation expirée une fois, après confirmation de Stripe', async () => {
    const result = await checkout(bob, product.variants[0]!.id);
    expect(result.status).toBe(201);
    const session = [...gateway.sessions.values()].find(
      (value) => value.orderId === result.body.orderId,
    )!;
    const before = await db.productVariant.findUniqueOrThrow({
      where: { id: product.variants[0]!.id },
    });
    const expired = { ...session, status: 'expired' };
    gateway.sessions.set(session.id, expired);
    const eventId = `evt_expired_${suffix}`;
    await webhook(expired, 'checkout.session.expired', eventId).expect(201);
    await webhook(expired, 'checkout.session.expired', eventId).expect(201);
    const after = await db.productVariant.findUniqueOrThrow({
      where: { id: product.variants[0]!.id },
    });
    expect(after.stockReserved).toBe(before.stockReserved - 1);
    expect(after.stockOnHand).toBe(before.stockOnHand);
    expect(
      (await db.order.findUniqueOrThrow({ where: { id: result.body.orderId } }))
        .status,
    ).toBe('CANCELLED');
  });

  it('un événement expiré tardif ne peut pas annuler une commande payée', async () => {
    await webhook(
      { ...paidSession, status: 'expired' },
      'checkout.session.expired',
    ).expect(201);
    expect(
      (await db.order.findUniqueOrThrow({ where: { id: paidOrderId } })).status,
    ).toBe('DELIVERED');
  });

  it('compense le stock si la création de session Stripe échoue définitivement', async () => {
    const before = await db.productVariant.findUniqueOrThrow({
      where: { id: product.variants[0]!.id },
    });
    gateway.failNext = true;
    const result = await checkout(bob, product.variants[0]!.id);
    expect([502, 503]).toContain(result.status);
    const after = await db.productVariant.findUniqueOrThrow({
      where: { id: product.variants[0]!.id },
    });
    expect(after.stockReserved).toBe(before.stockReserved);
    expect(after.stockOnHand).toBe(before.stockOnHand);
  });

  it('un timeout ambigu conserve la réservation puis reprend la même tentative sans double réservation', async () => {
    const variantId = product.variants[0]!.id;
    const before = await db.productVariant.findUniqueOrThrow({
      where: { id: variantId },
    });
    const key = randomUUID();
    gateway.ambiguousNext = true;
    const interrupted = await checkout(bob, variantId, key);
    expect([502, 503]).toContain(interrupted.status);
    const reserved = await db.productVariant.findUniqueOrThrow({
      where: { id: variantId },
    });
    expect(reserved.stockReserved).toBe(before.stockReserved + 1);
    const orders = await db.order.findMany({
      where: { userId: bob.id, idempotencyKey: key },
    });
    expect(orders).toHaveLength(1);
    expect(orders[0]!.status).toBe('PENDING_PAYMENT');
    const recovered = await api()
      .post('/api/v1/checkout/sessions')
      .set(auth(bob.token))
      .send({ addressId: bob.addressId, idempotencyKey: key })
      .expect(201);
    expect(recovered.body.orderId).toBe(orders[0]!.id);
    expect(
      (await db.productVariant.findUniqueOrThrow({ where: { id: variantId } }))
        .stockReserved,
    ).toBe(reserved.stockReserved);
    const session = [...gateway.sessions.values()].find(
      (value) => value.orderId === orders[0]!.id,
    )!;
    const expired = { ...session, status: 'expired' };
    gateway.sessions.set(session.id, expired);
    await webhook(expired, 'checkout.session.expired').expect(201);
    expect(
      (await db.productVariant.findUniqueOrThrow({ where: { id: variantId } }))
        .stockReserved,
    ).toBe(before.stockReserved);
  });

  it('deux requêtes de checkout et deux confirmations simultanées ne créent ni double commande ni double vente', async () => {
    const concurrentProduct = await createProduct(5, 'concurrence-idempotente');
    const variantId = concurrentProduct.variants[0]!.id;
    await clearCart(bob);
    await api()
      .post('/api/v1/cart/items')
      .set(auth(bob.token))
      .send({ variantId, quantity: 1 })
      .expect(201);
    const key = randomUUID();
    const checkoutRequests = await Promise.all(
      [0, 1].map(() =>
        api()
          .post('/api/v1/checkout/sessions')
          .set(auth(bob.token))
          .send({ addressId: bob.addressId, idempotencyKey: key }),
      ),
    );
    expect(checkoutRequests.map((result) => result.status)).toEqual([201, 201]);
    expect(checkoutRequests[0]!.body.orderId).toBe(
      checkoutRequests[1]!.body.orderId,
    );
    const orderId = checkoutRequests[0]!.body.orderId as string;
    expect(
      await db.order.count({ where: { userId: bob.id, idempotencyKey: key } }),
    ).toBe(1);
    const reserved = await db.productVariant.findUniqueOrThrow({
      where: { id: variantId },
    });
    expect(reserved.stockReserved).toBe(1);
    const session = [...gateway.sessions.values()].find(
      (value) => value.orderId === orderId,
    )!;
    const paid = {
      ...session,
      paymentStatus: 'paid',
      status: 'complete',
      paymentIntentId: `pi_concurrent_${suffix}`,
    };
    gateway.sessions.set(session.id, paid);
    const confirmations = await Promise.all([webhook(paid), webhook(paid)]);
    expect(confirmations.map((result) => result.status)).toEqual([201, 201]);
    const sold = await db.productVariant.findUniqueOrThrow({
      where: { id: variantId },
    });
    expect(sold.stockOnHand).toBe(4);
    expect(sold.stockReserved).toBe(0);
    expect(
      await db.orderStatusHistory.count({
        where: { orderId, toStatus: 'PAID' },
      }),
    ).toBe(1);
  });

  it('archives : le produit désactivé disparaît du public mais sa commande reste lisible', async () => {
    await api()
      .patch(`/api/v1/admin/products/${product.id}`)
      .set(auth(admin.token))
      .send({ isActive: false })
      .expect(200);
    await api().get(`/api/v1/products/${product.slug}`).expect(404);
    const detail = await api()
      .get(`/api/v1/orders/${paidOrderId}`)
      .set(auth(alice.token))
      .expect(200);
    expect(detail.body.items[0].productNameSnapshot).toContain('Bague recette');
  });

  it('rotation du refresh : origine requise, ancien token révoqué et cookie HttpOnly', async () => {
    const fresh = await api()
      .post('/api/v1/auth/login')
      .set('Origin', origin)
      .send({ email: bob.email, password })
      .expect(200);
    const cookies = fresh.headers['set-cookie'] as unknown as string[];
    expect(cookies.join(' ')).toContain('HttpOnly');
    const cookie = cookies.map((value) => value.split(';')[0]).join('; ');
    await api()
      .post('/api/v1/auth/refresh')
      .set('Cookie', cookie)
      .set('Origin', 'https://evil.example')
      .expect(403);
    const rotated = await api()
      .post('/api/v1/auth/refresh')
      .set('Cookie', cookie)
      .set('Origin', origin)
      .expect(200);
    expect(rotated.body.accessToken).toBeTruthy();
    await api()
      .post('/api/v1/auth/refresh')
      .set('Cookie', cookie)
      .set('Origin', origin)
      .expect(401);
  });
});
