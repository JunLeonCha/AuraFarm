import { TestBed } from '@angular/core/testing';
import { OrderDetail } from './order-detail';
import { testDoubles } from '../../../../testing';

describe('OrderDetail', () => {
  it('affiche un état accessible sans erreur', async () => {
    const doubles = testDoubles();
    await TestBed.configureTestingModule({
      imports: [OrderDetail],
      providers: doubles.providers,
    }).compileComponents();
    const fixture = TestBed.createComponent(OrderDetail);

    await fixture.whenStable();
    expect(fixture.componentInstance).toBeTruthy();
    expect(fixture.nativeElement.textContent.trim().length).toBeGreaterThan(0);
  });
});
