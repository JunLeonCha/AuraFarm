import { TestBed } from '@angular/core/testing';
import { Checkout } from './checkout';
import { testDoubles } from '../../../../testing';

describe('Checkout', () => {
  it('affiche un état accessible sans erreur', async () => {
    const doubles = testDoubles();
    await TestBed.configureTestingModule({
      imports: [Checkout],
      providers: doubles.providers,
    }).compileComponents();
    const fixture = TestBed.createComponent(Checkout);

    await fixture.whenStable();
    expect(fixture.componentInstance).toBeTruthy();
    expect(fixture.nativeElement.textContent.trim().length).toBeGreaterThan(0);
  });
});
