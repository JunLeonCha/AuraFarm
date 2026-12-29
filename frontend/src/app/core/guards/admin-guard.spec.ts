import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree } from '@angular/router';
import { adminGuard } from './admin-guard';
import { sampleUser, testDoubles } from '../../../testing';
describe('adminGuard', () => {
  it('redirige un client sans rôle administrateur vers son compte', async () => {
    const doubles = testDoubles();
    doubles.auth.user.set(sampleUser);
    TestBed.configureTestingModule({ providers: doubles.providers });
    const result = await TestBed.runInInjectionContext(() =>
      adminGuard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot),
    );
    expect(TestBed.inject(Router).serializeUrl(result as UrlTree)).toBe('/compte');
  });
  it('autorise uniquement la session administrateur', async () => {
    const doubles = testDoubles();
    doubles.auth.isAdmin.mockReturnValue(true);
    TestBed.configureTestingModule({ providers: doubles.providers });
    expect(
      await TestBed.runInInjectionContext(() =>
        adminGuard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot),
      ),
    ).toBe(true);
  });
});
