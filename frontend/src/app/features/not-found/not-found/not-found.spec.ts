import { TestBed } from '@angular/core/testing';
import { NotFound } from './not-found';
import { testDoubles } from '../../../../testing';

describe('NotFound', () => {
  it('affiche un état accessible sans erreur', async () => {
    const doubles = testDoubles();
    await TestBed.configureTestingModule({
      imports: [NotFound],
      providers: doubles.providers,
    }).compileComponents();
    const fixture = TestBed.createComponent(NotFound);

    await fixture.whenStable();
    expect(fixture.componentInstance).toBeTruthy();
    expect(fixture.nativeElement.textContent.trim().length).toBeGreaterThan(0);
  });
});
