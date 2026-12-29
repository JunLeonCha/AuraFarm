import { TestBed } from '@angular/core/testing';
import { Cart } from './cart';
import { sampleProduct, sampleUser, testDoubles } from '../../../testing';
import { CartLine, ServerCart } from '../models/models';

describe('Cart — quantités, persistance et fusion', () => {
  it('applique le plafond de quantité configuré même si le stock est plus grand', async () => {
    doubles.api.get.mockResolvedValueOnce({
      shippingFeeCents: 590,
      freeShippingThresholdCents: 15000,
      maxLineQuantity: 3,
    } as never);
    await cart.initialize();
    await expect(
      cart.add(
        sampleProduct,
        { ...sampleProduct.variants[0], stockOnHand: 20, stockReserved: 0, availableStock: 20 },
        4,
      ),
    ).rejects.toThrow('quantité');
  });
  let cart: Cart;
  let doubles: ReturnType<typeof testDoubles>;
  beforeEach(() => {
    localStorage.clear();
    doubles = testDoubles();
    TestBed.configureTestingModule({ providers: doubles.providers });
    cart = TestBed.inject(Cart);
  });
  function serverCart(items: CartLine[]): ServerCart {
    return { id: 'server-cart', items, subtotalCents: 8500, shippingCents: 590, totalCents: 9090 };
  }
  it('calcule les totaux en centimes sans perte et applique la livraison configurable', async () => {
    await cart.add(sampleProduct, sampleProduct.variants[0]);
    expect(cart.subtotalCents()).toBe(8500);
    expect(cart.shippingCents()).toBe(590);
    expect(cart.totalCents()).toBe(9090);
    await cart.add(sampleProduct, sampleProduct.variants[0]);
    expect(cart.subtotalCents()).toBe(17000);
    expect(cart.shippingCents()).toBe(0);
    expect(cart.count()).toBe(2);
  });
  it('refuse les quantités non entières et supérieures au stock vendable', async () => {
    await expect(cart.add(sampleProduct, sampleProduct.variants[0], 1.5)).rejects.toThrow(
      'quantité',
    );
    await expect(cart.add(sampleProduct, sampleProduct.variants[0], 3)).rejects.toThrow('quantité');
    expect(cart.count()).toBe(0);
    expect(localStorage.length).toBe(0);
  });
  it('persiste le panier visiteur et le restaure après le premier rendu', async () => {
    await cart.add(sampleProduct, sampleProduct.variants[0]);
    const stored = localStorage.getItem('aura-guest-cart');
    expect(stored).toContain('variant-1');
    cart.items.set([]);
    await cart.initialize();
    expect(cart.count()).toBe(1);
  });
  it('supprime la ligne lorsque sa quantité devient zéro', async () => {
    await cart.add(sampleProduct, sampleProduct.variants[0]);
    await cart.update(cart.items()[0], 0);
    expect(cart.items()).toEqual([]);
    expect(JSON.parse(localStorage.getItem('aura-guest-cart') ?? 'null')).toEqual([]);
  });
  it('fusionne seulement IDs et quantités, puis remplace les montants par ceux du serveur', async () => {
    await cart.add(sampleProduct, sampleProduct.variants[0]);
    const line = cart.items()[0];
    doubles.auth.user.set(sampleUser);
    doubles.api.post.mockResolvedValueOnce(serverCart([{ ...line, quantity: 2 }]) as never);
    await cart.mergeGuest();
    expect(doubles.api.post).toHaveBeenCalledWith('/cart/merge', {
      items: [{ variantId: 'variant-1', quantity: 1 }],
    });
    expect(cart.count()).toBe(2);
    expect(localStorage.getItem('aura-guest-cart')).toBeNull();
    expect(cart.notice()).toContain('fusionné');
  });
  it('conserve la sélection locale si la fusion serveur échoue', async () => {
    await cart.add(sampleProduct, sampleProduct.variants[0]);
    doubles.auth.user.set(sampleUser);
    doubles.api.post.mockRejectedValueOnce(new Error('indisponible'));
    await expect(cart.mergeGuest()).rejects.toThrow('indisponible');
    expect(localStorage.getItem('aura-guest-cart')).toContain('variant-1');
  });
  it('ignore un stockage navigateur malformé', async () => {
    localStorage.setItem('aura-guest-cart', 'not-json');
    await cart.initialize();
    expect(cart.items()).toEqual([]);
  });
  it('utilise les frais et le seuil publics configurés par le serveur', async () => {
    doubles.api.get.mockResolvedValueOnce({
      shippingFeeCents: 450,
      freeShippingThresholdCents: 15000,
    } as never);
    await cart.initialize();
    await cart.add(sampleProduct, sampleProduct.variants[0]);
    expect(cart.shippingCents()).toBe(450);
    expect(cart.freeShippingThresholdCents()).toBe(15000);
  });
});
