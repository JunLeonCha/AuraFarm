import { TestBed } from '@angular/core/testing';
import { Orders } from './orders';
import { testDoubles } from '../../../../testing';

describe('Orders', () => {
  it('affiche un état accessible sans erreur', async () => {
    const doubles = testDoubles();
    await TestBed.configureTestingModule({
      imports: [Orders],
      providers: doubles.providers,
    }).compileComponents();
    const fixture = TestBed.createComponent(Orders);

    await fixture.whenStable();
    expect(fixture.componentInstance).toBeTruthy();
    expect(fixture.nativeElement.textContent.trim().length).toBeGreaterThan(0);
  });
});
