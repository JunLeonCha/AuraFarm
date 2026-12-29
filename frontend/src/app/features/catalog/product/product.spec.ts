import { TestBed } from '@angular/core/testing';
import { Product } from './product';
import { testDoubles } from '../../../../testing';

describe('Product', () => {
  it('affiche un état accessible sans erreur', async () => {
    const doubles = testDoubles();
    await TestBed.configureTestingModule({
      imports: [Product],
      providers: doubles.providers,
    }).compileComponents();
    const fixture = TestBed.createComponent(Product);

    await fixture.whenStable();
    expect(fixture.componentInstance).toBeTruthy();
    expect(fixture.nativeElement.textContent.trim().length).toBeGreaterThan(0);
  });
});
