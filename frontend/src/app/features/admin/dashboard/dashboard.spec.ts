import { TestBed } from '@angular/core/testing';
import { Dashboard } from './dashboard';
import { testDoubles } from '../../../../testing';

describe('Dashboard', () => {
  it('affiche un état accessible sans erreur', async () => {
    const doubles = testDoubles();
    await TestBed.configureTestingModule({
      imports: [Dashboard],
      providers: doubles.providers,
    }).compileComponents();
    const fixture = TestBed.createComponent(Dashboard);

    await fixture.whenStable();
    expect(fixture.componentInstance).toBeTruthy();
    expect(fixture.nativeElement.textContent.trim().length).toBeGreaterThan(0);
  });
});
