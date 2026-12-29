import { TestBed } from '@angular/core/testing';
import { PaymentResult } from './payment-result';
import { testDoubles } from '../../../../testing';

describe('PaymentResult', () => {
  it('affiche un état accessible sans erreur', async () => {
    const doubles = testDoubles();
    await TestBed.configureTestingModule({
      imports: [PaymentResult],
      providers: doubles.providers,
    }).compileComponents();
    const fixture = TestBed.createComponent(PaymentResult);

    await fixture.whenStable();
    expect(fixture.componentInstance).toBeTruthy();
    expect(fixture.nativeElement.textContent.trim().length).toBeGreaterThan(0);
  });
});
