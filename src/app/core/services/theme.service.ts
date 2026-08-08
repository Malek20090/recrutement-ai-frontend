import { DOCUMENT } from '@angular/common';
import { Injectable, inject, signal } from '@angular/core';

import {
  AppTheme,
  ThemeId
} from '../../shared/models/theme.model';

const STORAGE_KEY = 'recrutement-ia-theme';
const DEFAULT_THEME_ID: ThemeId = 'indigo-violet';

const THEMES: readonly AppTheme[] = [
  {
    id: 'indigo-violet',
    name: 'Indigo / Violet',
    description: 'Moderne et professionnel',
    highlights: [
      'Couleur principale : Indigo',
      'Interface moderne et élégante',
      'Idéal pour un environnement professionnel'
    ],
    colors: {
      primary: '#4F46E5',
      primaryHover: '#4338CA',
      secondary: '#7C3AED',
      primarySoft: '#EEF2FF',
      sidebarBg: '#111827',
      sidebarText: '#CBD5E1',
      sidebarActiveBg: '#4F46E5',
      sidebarActiveText: '#FFFFFF',
      pageBg: '#F8FAFC',
      cardBg: '#FFFFFF',
      inputBg: '#FFFFFF',
      textPrimary: '#0F172A',
      textSecondary: '#64748B',
      borderColor: '#E2E8F0',
      tableHeaderBg: '#F8FAFC',
      hoverBg: '#F1F5F9',
      success: '#16A34A',
      warning: '#F59E0B',
      danger: '#EF4444',
      info: '#0EA5E9',
      shadowCard: '0 8px 24px rgba(15, 23, 42, 0.06)'
    }
  },
  {
    id: 'vert',
    name: 'Vert',
    description: 'Naturel et apaisant',
    highlights: [
      'Couleur principale : Vert',
      'Ambiance fraîche et équilibrée',
      'Idéal pour réduire la fatigue visuelle'
    ],
    colors: {
      primary: '#059669',
      primaryHover: '#047857',
      secondary: '#10B981',
      primarySoft: '#D1FAE5',
      sidebarBg: '#064E3B',
      sidebarText: '#D1FAE5',
      sidebarActiveBg: '#059669',
      sidebarActiveText: '#FFFFFF',
      pageBg: '#F7FCF9',
      cardBg: '#FFFFFF',
      inputBg: '#FFFFFF',
      textPrimary: '#0F172A',
      textSecondary: '#5B6B63',
      borderColor: '#DCEBE3',
      tableHeaderBg: '#F0FDF4',
      hoverBg: '#ECFDF5',
      success: '#16A34A',
      warning: '#F59E0B',
      danger: '#EF4444',
      info: '#0284C7',
      shadowCard: '0 8px 24px rgba(6, 78, 59, 0.08)'
    }
  },
  {
    id: 'sombre-violet',
    name: 'Sombre Violet',
    description: 'Élégant et moderne en mode sombre',
    highlights: [
      'Couleur principale : Violet',
      'Parfait pour les environnements sombres',
      'Réduit la fatigue oculaire'
    ],
    colors: {
      primary: '#7C3AED',
      primaryHover: '#6D28D9',
      secondary: '#4F46E5',
      primarySoft: '#2E245F',
      sidebarBg: '#090E1A',
      sidebarText: '#CBD5E1',
      sidebarActiveBg: '#7C3AED',
      sidebarActiveText: '#FFFFFF',
      pageBg: '#0F172A',
      cardBg: '#182235',
      inputBg: '#111827',
      textPrimary: '#F8FAFC',
      textSecondary: '#94A3B8',
      borderColor: '#273449',
      tableHeaderBg: '#111827',
      hoverBg: '#202B40',
      success: '#22C55E',
      warning: '#F59E0B',
      danger: '#F87171',
      info: '#38BDF8',
      shadowCard: '0 14px 36px rgba(0, 0, 0, 0.24)'
    }
  },
  {
    id: 'orange-clair',
    name: 'Orange clair',
    description: 'Chaleureux et accueillant',
    highlights: [
      'Couleur principale : Orange',
      'Ambiance chaleureuse et dynamique',
      'Idéal pour un look unique et positif'
    ],
    colors: {
      primary: '#F97316',
      primaryHover: '#EA580C',
      secondary: '#FB923C',
      primarySoft: '#FFEDD5',
      sidebarBg: '#FFF7ED',
      sidebarText: '#6B4E38',
      sidebarActiveBg: '#F97316',
      sidebarActiveText: '#FFFFFF',
      pageBg: '#FFFBF7',
      cardBg: '#FFFFFF',
      inputBg: '#FFFFFF',
      textPrimary: '#172033',
      textSecondary: '#6B7280',
      borderColor: '#FED7AA',
      tableHeaderBg: '#FFF7ED',
      hoverBg: '#FFEDD5',
      success: '#16A34A',
      warning: '#F59E0B',
      danger: '#EF4444',
      info: '#0EA5E9',
      shadowCard: '0 8px 24px rgba(154, 52, 18, 0.08)'
    }
  }
];

const DEFAULT_THEME =
  THEMES.find(theme => theme.id === DEFAULT_THEME_ID) ?? THEMES[0];

@Injectable({
  providedIn: 'root'
})
export class ThemeService {
  private readonly document = inject(DOCUMENT);
  private readonly activeTheme = signal<AppTheme>(DEFAULT_THEME);

  readonly currentTheme = this.activeTheme.asReadonly();

  getThemes(): readonly AppTheme[] {
    return THEMES;
  }

  getCurrentTheme(): AppTheme {
    return this.activeTheme();
  }

  setTheme(themeId: ThemeId | string): void {
    const theme = this.findTheme(themeId) ?? DEFAULT_THEME;

    this.activeTheme.set(theme);
    this.applyTheme(theme);
    this.storage?.setItem(STORAGE_KEY, theme.id);
  }

  loadSavedTheme(): void {
    const savedThemeId = this.storage?.getItem(STORAGE_KEY);
    const savedTheme = savedThemeId
      ? this.findTheme(savedThemeId)
      : undefined;
    const theme = savedTheme ?? DEFAULT_THEME;

    if (savedThemeId && !savedTheme) {
      this.storage?.removeItem(STORAGE_KEY);
    }

    this.activeTheme.set(theme);
    this.applyTheme(theme);
  }

  hasSelectedTheme(): boolean {
    const savedThemeId = this.storage?.getItem(STORAGE_KEY);

    return Boolean(
      savedThemeId &&
      this.findTheme(savedThemeId)
    );
  }

  resetTheme(): void {
    this.setTheme(DEFAULT_THEME_ID);
  }

  private findTheme(themeId: string): AppTheme | undefined {
    return THEMES.find(theme => theme.id === themeId);
  }

  private hexToRgb(hex: string): string {
    const normalized = hex.replace('#', '');
    const value = Number.parseInt(normalized, 16);
    const red = (value >> 16) & 255;
    const green = (value >> 8) & 255;
    const blue = value & 255;

    return `${red}, ${green}, ${blue}`;
  }
  private applyTheme(theme: AppTheme): void {
    const root = this.document.documentElement;
    const colors = theme.colors;
    const variables: Record<string, string> = {
      '--primary': colors.primary,
      '--primary-light': colors.primarySoft,
      '--primary-dark': colors.primaryHover,
      '--primary-rgb': this.hexToRgb(colors.primary),
      '--primary-gradient': `linear-gradient(135deg, ${colors.primary}, ${colors.secondary})`,
      '--primary-hover': colors.primaryHover,
      '--primary-soft': colors.primarySoft,
      '--secondary': colors.secondary,
      '--background': colors.pageBg,
      '--background-secondary': colors.hoverBg,
      '--surface': colors.cardBg,
      '--surface-transparent': `color-mix(in srgb, ${colors.cardBg} 72%, transparent)`,
      '--surface-secondary': colors.hoverBg,
      '--sidebar-bg': colors.sidebarBg,
      '--sidebar-background': colors.sidebarBg,
      '--sidebar-text': colors.sidebarText,
      '--sidebar-active-bg': colors.sidebarActiveBg,
      '--sidebar-active': colors.sidebarActiveBg,
      '--sidebar-active-text': colors.sidebarActiveText,
      '--page-bg': colors.pageBg,
      '--card-bg': colors.cardBg,
      '--input-bg': colors.inputBg,
      '--input-background': colors.inputBg,
      '--text-primary': colors.textPrimary,
      '--text-secondary': colors.textSecondary,
      '--border-color': colors.borderColor,
      '--table-header-bg': colors.tableHeaderBg,
      '--hover-bg': colors.hoverBg,
      '--success': colors.success,
      '--warning': colors.warning,
      '--danger': colors.danger,
      '--info': colors.info,
      '--shadow-card': colors.shadowCard,
      '--glow-color': `color-mix(in srgb, ${colors.primary} 30%, transparent)`,
      '--energy-line': `color-mix(in srgb, ${colors.secondary} 72%, transparent)`,
      '--particle-color': colors.primary
    };

    root.setAttribute('data-theme', theme.id);

    Object.entries(variables).forEach(([name, value]) => {
      root.style.setProperty(name, value);
    });
  }
  private get storage(): Storage | null {
    return this.document.defaultView?.localStorage ?? null;
  }
}



