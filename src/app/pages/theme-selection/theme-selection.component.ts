import {
  CommonModule,
  DOCUMENT
} from '@angular/common';
import {
  Component,
  OnDestroy,
  inject
} from '@angular/core';
import {
  Router
} from '@angular/router';

import { ThemeService } from '../../core/services/theme.service';
import {
  AppTheme,
  ThemeId
} from '../../shared/models/theme.model';

@Component({
  selector: 'app-theme-selection',
  standalone: true,
  imports: [
    CommonModule
  ],
  templateUrl: './theme-selection.component.html',
  styleUrl: './theme-selection.component.scss'
})
export class ThemeSelectionComponent implements OnDestroy {
  private readonly themeService = inject(ThemeService);
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);
  private readonly timers: ReturnType<typeof setTimeout>[] = [];

  readonly themes = this.themeService.getThemes();
  readonly currentTheme = this.themeService.currentTheme;

  applyingThemeId: ThemeId | null = null;
  successThemeId: ThemeId | null = null;
  pageLeaving = false;

  choisirTheme(themeId: ThemeId): void {
    if (this.selectionBloquee()) {
      return;
    }

    this.applyingThemeId = themeId;
    this.successThemeId = null;
    this.document.body.classList.add('theme-transitioning');

    this.addTimer(() => {
      this.themeService.setTheme(themeId);
      this.successThemeId = themeId;
    }, 160);

    this.addTimer(() => {
      this.pageLeaving = true;
    }, 500);

    this.addTimer(() => {
      void this.router.navigate(['/splash']);
    }, 760);

    this.addTimer(() => {
      this.nettoyerTransition();
    }, 820);
  }

  continuerVersApplication(): void {
    if (this.selectionBloquee()) {
      return;
    }

    if (!this.themeService.hasSelectedTheme()) {
      this.themeService.resetTheme();
    }

    this.document.body.classList.add('theme-transitioning');
    this.pageLeaving = true;

    this.addTimer(() => {
      void this.router.navigate(['/splash']);
    }, 450);

    this.addTimer(() => {
      this.nettoyerTransition();
    }, 520);
  }

  themeSelectionne(): boolean {
    return this.themeService.hasSelectedTheme();
  }

  themeActuel(theme: AppTheme): boolean {
    return this.currentTheme().id === theme.id;
  }

  palette(theme: AppTheme): string[] {
    return [
      theme.colors.sidebarBg,
      theme.colors.primary,
      theme.colors.secondary,
      theme.colors.primarySoft,
      theme.colors.cardBg,
      theme.colors.borderColor
    ];
  }

  selectionEnCours(theme: AppTheme): boolean {
    return this.applyingThemeId === theme.id &&
      this.successThemeId !== theme.id;
  }

  selectionReussie(theme: AppTheme): boolean {
    return this.successThemeId === theme.id;
  }

  selectionBloquee(): boolean {
    return this.applyingThemeId !== null || this.pageLeaving;
  }

  delaiCarte(index: number): string {
    return `${(index + 1) * 100}ms`;
  }

  delaiPastille(index: number): string {
    return `${index * 45}ms`;
  }

  stylesTheme(theme: AppTheme): Record<string, string> {
    return {
      '--preview-primary': theme.colors.primary,
      '--preview-secondary': theme.colors.secondary,
      '--preview-sidebar': theme.colors.sidebarBg,
      '--preview-sidebar-text': theme.colors.sidebarText,
      '--preview-page': theme.colors.pageBg,
      '--preview-card': theme.colors.cardBg,
      '--preview-input': theme.colors.inputBg,
      '--preview-text': theme.colors.textPrimary,
      '--preview-muted': theme.colors.textSecondary,
      '--preview-border': theme.colors.borderColor,
      '--preview-table': theme.colors.tableHeaderBg,
      '--preview-soft': theme.colors.primarySoft,
      '--preview-success': theme.colors.success,
      '--preview-warning': theme.colors.warning
    };
  }

  identifierTheme(
    _index: number,
    theme: AppTheme
  ): ThemeId {
    return theme.id;
  }

  ngOnDestroy(): void {
    this.timers.forEach(timer => clearTimeout(timer));
    this.nettoyerTransition();
  }

  private addTimer(
    callback: () => void,
    delay: number
  ): void {
    this.timers.push(setTimeout(callback, delay));
  }

  private nettoyerTransition(): void {
    this.document.body.classList.remove('theme-transitioning');
  }
}
