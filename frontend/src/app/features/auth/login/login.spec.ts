import { TestBed } from '@angular/core/testing';
import { Login } from './login';
import { testDoubles } from '../../../../testing';

describe('Login', () => {
  it('refuse un email invalide avant tout appel serveur', async () => {
    const doubles = testDoubles();
    await TestBed.configureTestingModule({
      imports: [Login],
      providers: doubles.providers,
    }).compileComponents();
    const component = TestBed.createComponent(Login).componentInstance;
    component.form.setValue({ email: 'incorrect', password: 'password' });
    await component.submit();
    expect(doubles.auth.login).not.toHaveBeenCalled();
    expect(component.form.controls.email.invalid).toBe(true);
  });
  it('signale un mot de passe absent dans le formulaire', async () => {
    const doubles = testDoubles();
    await TestBed.configureTestingModule({
      imports: [Login],
      providers: doubles.providers,
    }).compileComponents();
    const fixture = TestBed.createComponent(Login);
    fixture.componentInstance.form.setValue({ email: 'camille@aura.local', password: '' });
    await fixture.componentInstance.submit();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Le mot de passe est requis.');
    expect(doubles.auth.login).not.toHaveBeenCalled();
  });
  it('affiche un état accessible sans erreur', async () => {
    const doubles = testDoubles();
    await TestBed.configureTestingModule({
      imports: [Login],
      providers: doubles.providers,
    }).compileComponents();
    const fixture = TestBed.createComponent(Login);

    await fixture.whenStable();
    expect(fixture.componentInstance).toBeTruthy();
    expect(fixture.nativeElement.textContent.trim().length).toBeGreaterThan(0);
  });
});
