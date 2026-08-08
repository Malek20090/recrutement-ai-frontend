import { DOCUMENT } from '@angular/common';
import {
  HttpInterceptorFn
} from '@angular/common/http';
import { inject } from '@angular/core';

import { environment } from '../../../environments/environment';
import { LoginResponse } from '../../shared/models/utilisateur.model';
import { AUTH_STORAGE_KEY } from '../services/auth.service';

export const authTokenInterceptor: HttpInterceptorFn = (request, next) => {
  if (!request.url.startsWith(environment.apiBaseUrl)) {
    return next(request);
  }

  const document = inject(DOCUMENT);
  const token = lireToken(document.defaultView?.localStorage ?? null);

  if (!token) {
    return next(request);
  }

  return next(
    request.clone({
      setHeaders: {
        Authorization: `Bearer ${token}`
      }
    })
  );
};

function lireToken(storage: Storage | null): string | null {
  const raw = storage?.getItem(AUTH_STORAGE_KEY);

  if (!raw) {
    return null;
  }

  try {
    const session = JSON.parse(raw) as LoginResponse;
    return session.token ?? null;
  } catch {
    return null;
  }
}