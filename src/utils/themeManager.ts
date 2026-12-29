export type AppThemeId = 'teal' | 'emerald' | 'indigo' | 'crimson' | 'navy';

export interface AppThemeOption {
  id: AppThemeId;
  name: string;
  description: string;
  primaryHex: string;
  darkHex: string;
  tintHex: string;
}

export const THEME_STORAGE_KEY = 'nbm_app_theme_v1';
export const DEFAULT_APP_THEME: AppThemeId = 'teal';

export const APP_THEMES: AppThemeOption[] = [
  {
    id: 'teal',
    name: 'Clinical Teal',
    description: 'Fresh medical teal & crisp white',
    primaryHex: '#0F6B6E',
    darkHex: '#0C5457',
    tintHex: '#E3F4F4',
  },
  {
    id: 'emerald',
    name: 'Forest Emerald',
    description: 'Matches New Barakkath logo',
    primaryHex: '#0B5D3B',
    darkHex: '#08472D',
    tintHex: '#E4F4EC',
  },
  {
    id: 'indigo',
    name: 'Royal Indigo',
    description: 'Modern clinical violet-blue',
    primaryHex: '#3730A3',
    darkHex: '#2D268A',
    tintHex: '#ECEFFE',
  },
  {
    id: 'crimson',
    name: 'Warm Crimson',
    description: 'High-contrast medical red accent',
    primaryHex: '#9B2226',
    darkHex: '#7E1B1E',
    tintHex: '#FCEAEA',
  },
  {
    id: 'navy',
    name: 'Classic Navy',
    description: 'Original deep blue pharmacy UI',
    primaryHex: '#0F3D7A',
    darkHex: '#0B2D5C',
    tintHex: '#E7F0FB',
  },
];

export function isValidThemeId(value: string | null): value is AppThemeId {
  return APP_THEMES.some((theme) => theme.id === value);
}

export function loadStoredTheme(): AppThemeId {
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (isValidThemeId(raw)) return raw;
  } catch {
    // Ignore storage errors (private browsing, restricted iframe)
  }
  return DEFAULT_APP_THEME;
}

export function applyTheme(themeId: AppThemeId): void {
  document.documentElement.dataset.theme = themeId;
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, themeId);
  } catch {
    // Ignore storage errors
  }
}
