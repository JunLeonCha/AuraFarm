import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Auth } from '../services/auth';
export const adminGuard: CanActivateFn = async () => {
  const auth = inject(Auth);
  const router = inject(Router);
  await auth.initialize();
  return auth.isAdmin() ? true : router.createUrlTree([auth.user() ? '/compte' : '/connexion']);
};
