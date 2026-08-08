import { CommonModule } from '@angular/common';
import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

import { ThemeService } from '../../core/services/theme.service';
import {
  AppTheme,
  ThemeId
} from '../../shared/models/theme.model';

@Component({
  selector: 'app-parametres',
  standalone: true,
  imports: [
    CommonModule,
    RouterLink
  ],
  templateUrl: './parametres.html',
  styleUrl: './parametres.css'
})
export class Parametres {
  private readonly themeService = inject(ThemeService);

  readonly themes = this.themeService.getThemes();
  readonly currentTheme = this.themeService.currentTheme;

  choisirTheme(themeId: ThemeId): void {
    this.themeService.setTheme(themeId);
  }

  restaurerThemeDefaut(): void {
    this.themeService.resetTheme();
  }

  themeActuel(theme: AppTheme): boolean {
    return this.currentTheme().id === theme.id;
  }

  stylesTheme(theme: AppTheme): Record<string, string> {
    return {
      '--option-primary': theme.colors.primary,
      '--option-secondary': theme.colors.secondary,
      '--option-sidebar': theme.colors.sidebarBg,
      '--option-page': theme.colors.pageBg,
      '--option-card': theme.colors.cardBg
    };
  }

  identifierTheme(
    _index: number,
    theme: AppTheme
  ): ThemeId {
    return theme.id;
  }
}
