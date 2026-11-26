import {
  HttpErrorResponse,
  HttpInterceptorFn
} from '@angular/common/http';
import { inject } from '@angular/core';
import {
  Observable,
  catchError,
  switchMap,
  take,
  throwError
} from 'rxjs';

import { AuthService } from '../services/auth.service';
import { environment } from '../../../environments/environment';

const ENDPOINTS_SANS_REFRESH = ['/auth/login', '/auth/refresh', '/auth/register'];

let rafraichissementEnCours$: Observable<unknown> | null = null;

export const authRefreshInterceptor: HttpInterceptorFn = (request, next) => {
  if (
    !request.url.startsWith(environment.apiBaseUrl) ||
    ENDPOINTS_SANS_REFRESH.some(endpoint => request.url.includes(endpoint))
  ) {
    return next(request);
  }

  const authService = inject(AuthService);

  return next(request).pipe(
    catchError((erreur: unknown) => {
      if (!(erreur instanceof HttpErrorResponse) || erreur.status !== 401) {
        return throwError(() => erreur);
      }

      if (!rafraichissementEnCours$) {
        rafraichissementEnCours$ = authService.refresh().pipe(
          catchError(erreurRefresh => {
            authService.logout();
            return throwError(() => erreurRefresh);
          })
        );
      }

      return rafraichissementEnCours$.pipe(
        take(1),
        switchMap(() => {
          rafraichissementEnCours$ = null;
          return next(request);
        }),
        catchError(erreurRefresh => {
          rafraichissementEnCours$ = null;
          return throwError(() => erreurRefresh);
        })
      );
    })
  );
};
