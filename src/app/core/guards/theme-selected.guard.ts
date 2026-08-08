import { inject } from '@angular/core';
import {
  CanActivateFn,
  Router
} from '@angular/router';

import { ThemeService } from '../services/theme.service';

export const themeSelectedGuard: CanActivateFn = () => {
  const themeService = inject(ThemeService);
  const router = inject(Router);

  if (themeService.hasSelectedTheme()) {
    return true;
  }

  return router.createUrlTree(['/choix-theme']);
};
