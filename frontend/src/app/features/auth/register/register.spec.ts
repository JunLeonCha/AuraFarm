import { TestBed } from '@angular/core/testing';
import { Register } from './register';
import { testDoubles } from '../../../../testing';

describe('Register', () => {
  it('refuse les mots de passe faibles', async () => {
    const doubles = testDoubles();
    await TestBed.configureTestingModule({
      imports: [Register],
      providers: doubles.providers,
    }).compileComponents();
    const component = TestBed.createComponent(Register).componentInstance;
    component.form.setValue({
      firstName: 'Camille',
      lastName: 'Martin',
      email: 'camille@aura.local',
      password: 'tropfaible',
      confirm: 'tropfaible',
    });
    await component.submit();
    expect(component.form.invalid).toBe(true);
    expect(doubles.auth.register).not.toHaveBeenCalled();
  });
  it('refuse une confirmation différente sans créer de compte', async () => {
    const doubles = testDoubles();
    await TestBed.configureTestingModule({
      imports: [Register],
      providers: doubles.providers,
    }).compileComponents();
    const component = TestBed.createComponent(Register).componentInstance;
    component.form.setValue({
      firstName: 'Camille',
      lastName: 'Martin',
      email: 'camille@aura.local',
      password: 'AuraClient2026!',
      confirm: 'Different2026!',
    });
    await component.submit();
    expect(component.error()).toContain('ne correspondent pas');
    expect(doubles.auth.register).not.toHaveBeenCalled();
  });
  it('affiche un état accessible sans erreur', async () => {
    const doubles = testDoubles();
    await TestBed.configureTestingModule({
      imports: [Register],
      providers: doubles.providers,
    }).compileComponents();
    const fixture = TestBed.createComponent(Register);

    await fixture.whenStable();
    expect(fixture.componentInstance).toBeTruthy();
    expect(fixture.nativeElement.textContent.trim().length).toBeGreaterThan(0);
  });
});
