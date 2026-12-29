import { TestBed } from '@angular/core/testing';
import { App } from './app';
import { testDoubles } from '../testing';

describe('App', () => {
  it('affiche un état accessible sans erreur', async () => {
    const doubles = testDoubles();
    await TestBed.configureTestingModule({
      imports: [App],
      providers: doubles.providers,
    }).compileComponents();
    const fixture = TestBed.createComponent(App);

    await fixture.whenStable();
    expect(fixture.componentInstance).toBeTruthy();
    expect(fixture.nativeElement.textContent.trim().length).toBeGreaterThan(0);
  });
});
