import { inject } from '@angular/core';
import {
  CanActivateFn,
  Router
} from '@angular/router';

import { AuthService } from '../services/auth.service';
import { RoleUtilisateur } from '../../shared/models/utilisateur.model';

export const roleGuard: CanActivateFn = route => {
  const authService = inject(AuthService);
  const router = inject(Router);
  const roles = (route.data?.['roles'] ?? []) as RoleUtilisateur[];

  if (roles.length === 0 || authService.roleAutorise(roles)) {
    return true;
  }

  return router.createUrlTree([authService.routeParDefaut()]);
};
