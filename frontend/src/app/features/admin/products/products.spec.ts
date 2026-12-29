import { TestBed } from '@angular/core/testing';
import { Products } from './products';
import { testDoubles } from '../../../../testing';

describe('Products', () => {
  it('affiche un état accessible sans erreur', async () => {
    const doubles = testDoubles();
    await TestBed.configureTestingModule({
      imports: [Products],
      providers: doubles.providers,
    }).compileComponents();
    const fixture = TestBed.createComponent(Products);

    await fixture.whenStable();
    expect(fixture.componentInstance).toBeTruthy();
    expect(fixture.nativeElement.textContent.trim().length).toBeGreaterThan(0);
  });
});
