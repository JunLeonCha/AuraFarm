import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Auth } from '../services/auth';
export const authGuard: CanActivateFn = async (_route, state) => {
  const auth = inject(Auth);
  const router = inject(Router);
  await auth.initialize();
  return auth.user()
    ? true
    : router.createUrlTree(['/connexion'], { queryParams: { retour: state.url } });
};
