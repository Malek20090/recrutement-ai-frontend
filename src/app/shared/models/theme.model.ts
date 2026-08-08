export type ThemeId =
  | 'indigo-violet'
  | 'vert'
  | 'sombre-violet'
  | 'orange-clair';

export interface ThemeColors {
  primary: string;
  primaryHover: string;
  secondary: string;
  primarySoft: string;
  sidebarBg: string;
  sidebarText: string;
  sidebarActiveBg: string;
  sidebarActiveText: string;
  pageBg: string;
  cardBg: string;
  inputBg: string;
  textPrimary: string;
  textSecondary: string;
  borderColor: string;
  tableHeaderBg: string;
  hoverBg: string;
  success: string;
  warning: string;
  danger: string;
  info: string;
  shadowCard: string;
}

export interface AppTheme {
  id: ThemeId;
  name: string;
  description: string;
  highlights: string[];
  colors: ThemeColors;
}
