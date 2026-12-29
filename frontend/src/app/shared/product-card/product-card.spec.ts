import { TestBed } from '@angular/core/testing';
import { ProductCard } from './product-card';
import { testDoubles, sampleProduct } from '../../../testing';

describe('ProductCard', () => {
  it('affiche un état accessible sans erreur', async () => {
    const doubles = testDoubles();
    await TestBed.configureTestingModule({
      imports: [ProductCard],
      providers: doubles.providers,
    }).compileComponents();
    const fixture = TestBed.createComponent(ProductCard);
    fixture.componentRef.setInput('product', sampleProduct);
    await fixture.whenStable();
    expect(fixture.componentInstance).toBeTruthy();
    expect(fixture.nativeElement.textContent.trim().length).toBeGreaterThan(0);
  });
});
