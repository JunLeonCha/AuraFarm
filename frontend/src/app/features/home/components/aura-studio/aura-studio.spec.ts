import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { AuraStudio } from './aura-studio';
import { Cart } from '../../../../core/services/cart';
import { Product, Variant } from '../../../../core/models/models';
import { sampleProduct } from '../../../../../testing';

describe('AuraStudio', () => {
  let fixture: ComponentFixture<AuraStudio>;
  let component: AuraStudio;
  const soldOut: Variant = {
    ...sampleProduct.variants[0]!,
    id: 'sold-out',
    size: '50',
    availableStock: 0,
  };
  const available: Variant = {
    ...sampleProduct.variants[0]!,
    id: 'available',
    size: '54',
    priceCents: 9850,
    availableStock: 3,
  };
  const first: Product = {
    ...sampleProduct,
    variants: [soldOut, available, { ...available, id: 'inactive', isActive: false }],
  };
  const second: Product = {
    ...sampleProduct,
    id: 'product-2',
    slug: 'collier-aube',
    name: 'Collier Aube',
    variants: [{ ...available, id: 'necklace', size: null, finish: 'Argent', priceCents: 12590 }],
  };
  let add: ReturnType<
    typeof vi.fn<(product: Product, variant: Variant, quantity: number) => Promise<void>>
  >;

  beforeEach(async () => {
    add = vi.fn(async () => undefined);
    await TestBed.configureTestingModule({
      imports: [AuraStudio],
      providers: [provideRouter([]), { provide: Cart, useValue: { add } }],
    }).compileComponents();
    fixture = TestBed.createComponent(AuraStudio);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('products', [first, second]);
    await fixture.whenStable();
  });

  it('choisit la première variante active en stock et affiche son prix exact', () => {
    expect(component.variant()?.id).toBe('available');
    expect(component.priceCents()).toBe(9850);
    expect(component.stock()).toBe(3);
    expect(component.variants()).toHaveLength(2);
    const price = fixture.nativeElement
      .querySelector('.studio-price')
      .textContent.replace(/\s/g, '');
    expect(price).toBe('98,50€');
    expect(fixture.nativeElement.querySelector('.studio-product-link').getAttribute('href')).toBe(
      '/bijoux/bague-eclat',
    );
  });

  it('interdit l’ajout d’une variante épuisée après une vraie sélection', async () => {
    const select = fixture.nativeElement.querySelector('#studio-variant') as HTMLSelectElement;
    select.value = 'sold-out';
    select.dispatchEvent(new Event('change'));
    await fixture.whenStable();
    expect(component.variant()?.id).toBe('sold-out');
    expect(component.stock()).toBe(0);
    expect(fixture.nativeElement.querySelector('.studio-add').disabled).toBe(true);
    await component.addToCart();
    expect(add).not.toHaveBeenCalled();
  });

  it('ajoute la référence et la variante choisies puis nomme la pièce dans le retour', async () => {
    component.chooseProduct(second);
    await fixture.whenStable();
    await component.addToCart();
    await fixture.whenStable();
    expect(add).toHaveBeenCalledExactlyOnceWith(second, second.variants[0], 1);
    expect(component.notice()).toContain('Collier Aube — Argent');
    expect(fixture.nativeElement.querySelector('[role="status"]').textContent).toContain(
      'a rejoint votre panier',
    );
    expect(
      fixture.nativeElement.querySelector('.studio-price').textContent.replace(/\s/g, ''),
    ).toBe('125,90€');
  });

  it('verrouille les doubles ajouts pendant la requête', async () => {
    let complete!: () => void;
    add.mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          complete = resolve;
        }),
    );
    const pending = component.addToCart();
    await fixture.whenStable();
    expect(component.busy()).toBe(true);
    expect(fixture.nativeElement.querySelector('.studio-add').disabled).toBe(true);
    await component.addToCart();
    expect(add).toHaveBeenCalledTimes(1);
    complete();
    await pending;
    expect(component.busy()).toBe(false);
  });

  it('expose une erreur de stock et réactive le bouton après échec', async () => {
    add.mockRejectedValue(new Error('Le stock de cette variante a changé.'));
    await component.addToCart();
    await fixture.whenStable();
    expect(component.busy()).toBe(false);
    expect(component.notice()).toBe('');
    expect(fixture.nativeElement.querySelector('[role="alert"]').textContent).toContain(
      'Le stock de cette variante a changé.',
    );
    expect(fixture.nativeElement.querySelector('.studio-add').disabled).toBe(false);
  });

  it('boucle entre les pièces et réinitialise la variante et la composition', async () => {
    component.chooseVariant('sold-out');
    component.setAngle(17);
    component.stepProduct(-1);
    await fixture.whenStable();
    expect(component.product()?.id).toBe('product-2');
    expect(component.variant()?.id).toBe('necklace');
    expect(component.angle()).toBe(0);
    component.stepProduct(1);
    expect(component.product()?.id).toBe(first.id);
    expect(component.variant()?.id).toBe('available');
  });

  it('borne le curseur et conserve le décor choisi en changeant de bijou', async () => {
    component.setAngle(60);
    expect(component.angle()).toBe(24);
    component.setAngle(-80);
    expect(component.angle()).toBe(-24);
    component.chooseScene('sauge');
    component.chooseProduct(second);
    await fixture.whenStable();
    expect(component.scene()).toBe('sauge');
    expect(
      fixture.nativeElement.querySelector('.studio-stage').classList.contains('scene-sauge'),
    ).toBe(true);
    expect(
      fixture.nativeElement.querySelector('.scene-swatch-sauge').getAttribute('aria-pressed'),
    ).toBe('true');
  });

  it('réserve la description complète à la fiche sans modifier le produit', async () => {
    const full = 'Une pièce lumineuse. Entretien : conserver au sec et éviter le parfum.';
    const product = { ...first, description: full };
    fixture.componentRef.setInput('products', [product]);
    await fixture.whenStable();
    expect(component.description()).toBe('Une pièce lumineuse.');
    expect(fixture.nativeElement.querySelector('.studio-description').textContent).toBe(
      'Une pièce lumineuse.',
    );
    expect(component.product()?.description).toBe(full);
    fixture.componentRef.setInput('products', [{ ...first, description: 'Un éclat '.repeat(40) }]);
    await fixture.whenStable();
    expect(component.description().length).toBeLessThanOrEqual(220);
    expect(component.description().endsWith('…')).toBe(true);
  });

  it('réconcilie la sélection si le catalogue change et affiche un état vide utilisable', async () => {
    component.chooseProduct(second);
    fixture.componentRef.setInput('products', [first]);
    await fixture.whenStable();
    expect(component.product()?.id).toBe(first.id);
    expect(component.variant()?.id).toBe('available');
    fixture.componentRef.setInput('products', []);
    await fixture.whenStable();
    expect(component.canAdd()).toBe(false);
    expect(fixture.nativeElement.querySelector('.studio-empty').textContent).toContain(
      'La sélection arrive bientôt',
    );
    expect(fixture.nativeElement.querySelector('.studio-empty a').getAttribute('href')).toBe(
      '/catalogue',
    );
  });
});
