import { TestBed } from '@angular/core/testing';
import { Account } from './account';
import { testDoubles } from '../../../../testing';

describe('Account', () => {
  it('affiche un état accessible sans erreur', async () => {
    const doubles = testDoubles();
    await TestBed.configureTestingModule({
      imports: [Account],
      providers: doubles.providers,
    }).compileComponents();
    const fixture = TestBed.createComponent(Account);

    await fixture.whenStable();
    expect(fixture.componentInstance).toBeTruthy();
    expect(fixture.nativeElement.textContent.trim().length).toBeGreaterThan(0);
  });
});
