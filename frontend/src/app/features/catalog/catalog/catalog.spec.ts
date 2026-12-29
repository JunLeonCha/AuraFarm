import { TestBed } from '@angular/core/testing';
import { Catalog } from './catalog';
import { testDoubles } from '../../../../testing';

describe('Catalog', () => {
  it('convertit le budget affiché en euros vers les centimes attendus par l’API', async () => {
    const doubles = testDoubles();
    await TestBed.configureTestingModule({
      imports: [Catalog],
      providers: doubles.providers,
    }).compileComponents();
    const component = TestBed.createComponent(Catalog).componentInstance;
    component.filters = {
      q: 'Éclat',
      category: 'bagues',
      material: 'Or',
      minPrice: '80.50',
      maxPrice: '120',
      sort: 'price-asc',
    };
    await component.load();
    expect(doubles.api.get).toHaveBeenCalledWith('/products', {
      search: 'Éclat',
      category: 'bagues',
      material: 'Or',
      sort: 'price-asc',
      minPrice: 8050,
      maxPrice: 12000,
      page: 1,
      limit: 12,
    });
  });
  it('affiche un état accessible sans erreur', async () => {
    const doubles = testDoubles();
    await TestBed.configureTestingModule({
      imports: [Catalog],
      providers: doubles.providers,
    }).compileComponents();
    const fixture = TestBed.createComponent(Catalog);

    await fixture.whenStable();
    expect(fixture.componentInstance).toBeTruthy();
    expect(fixture.nativeElement.textContent.trim().length).toBeGreaterThan(0);
  });
});
