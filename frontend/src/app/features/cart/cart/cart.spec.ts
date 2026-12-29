import { TestBed } from '@angular/core/testing';
import { Cart } from './cart';
import { testDoubles } from '../../../../testing';

describe('Cart', () => {
  it('affiche un état accessible sans erreur', async () => {
    const doubles = testDoubles();
    await TestBed.configureTestingModule({
      imports: [Cart],
      providers: doubles.providers,
    }).compileComponents();
    const fixture = TestBed.createComponent(Cart);

    await fixture.whenStable();
    expect(fixture.componentInstance).toBeTruthy();
    expect(fixture.nativeElement.textContent.trim().length).toBeGreaterThan(0);
  });
});
