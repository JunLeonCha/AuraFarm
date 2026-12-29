import { TestBed } from '@angular/core/testing';
import { Home } from './home';
import { testDoubles } from '../../../../testing';

describe('Home', () => {
  it('change le regard et conserve le bon visuel', async () => {
    const doubles = testDoubles();
    await TestBed.configureTestingModule({
      imports: [Home],
      providers: doubles.providers,
    }).compileComponents();
    const component = TestBed.createComponent(Home).componentInstance;
    expect(component.scene().image).toBe('/images/hero.jpg');
    component.selectScene(1);
    expect(component.scene()).toMatchObject({ name: 'Geste libre', image: '/images/atelier.jpg' });
    component.selectScene(99);
    expect(component.selectedScene()).toBe(1);
  });
  it('affiche un état accessible sans erreur', async () => {
    const doubles = testDoubles();
    await TestBed.configureTestingModule({
      imports: [Home],
      providers: doubles.providers,
    }).compileComponents();
    const fixture = TestBed.createComponent(Home);

    await fixture.whenStable();
    expect(fixture.componentInstance).toBeTruthy();
    expect(fixture.nativeElement.textContent.trim().length).toBeGreaterThan(0);
  });
});
