import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree } from '@angular/router';
import { authGuard } from './auth-guard';
import { sampleUser, testDoubles } from '../../../testing';

describe('authGuard', () => {
  it('conserve la destination lors de la redirection vers la connexion', async () => {
    const doubles = testDoubles();
    TestBed.configureTestingModule({ providers: doubles.providers });
    const result = await TestBed.runInInjectionContext(() =>
      authGuard({} as ActivatedRouteSnapshot, { url: '/commande' } as RouterStateSnapshot),
    );
    expect(result instanceof UrlTree).toBe(true);
    expect(TestBed.inject(Router).serializeUrl(result as UrlTree)).toBe(
      '/connexion?retour=%2Fcommande',
    );
  });
  it('autorise le client authentifié après restauration de la session', async () => {
    const doubles = testDoubles();
    doubles.auth.user.set(sampleUser);
    TestBed.configureTestingModule({ providers: doubles.providers });
    expect(
      await TestBed.runInInjectionContext(() =>
        authGuard({} as ActivatedRouteSnapshot, { url: '/compte' } as RouterStateSnapshot),
      ),
    ).toBe(true);
    expect(doubles.auth.initialize).toHaveBeenCalledOnce();
  });
});
