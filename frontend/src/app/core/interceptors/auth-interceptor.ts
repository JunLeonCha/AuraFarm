import { inject } from '@angular/core';
import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { catchError, from, switchMap, throwError } from 'rxjs';
import { Auth } from '../services/auth';
export const authInterceptor: HttpInterceptorFn = (request, next) => {
  if (!request.url.startsWith('/api/v1')) return next(request);
  const auth = inject(Auth);
  const token = auth.accessToken();
  const authorized = request.clone({
    withCredentials: true,
    ...(token ? { setHeaders: { Authorization: 'Bearer ' + token } } : {}),
  });
  return next(authorized).pipe(
    catchError((error: unknown) => {
      if (!(error instanceof HttpErrorResponse) || error.status !== 401 || !token)
        return throwError(() => error);
      return from(auth.refresh()).pipe(
        switchMap((ok) =>
          ok
            ? next(
                request.clone({
                  withCredentials: true,
                  setHeaders: { Authorization: 'Bearer ' + auth.accessToken() },
                }),
              )
            : throwError(() => error),
        ),
      );
    }),
  );
};
