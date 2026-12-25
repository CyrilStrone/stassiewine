import type { PrimaryColor, ThemePreset } from '@stassiewine/contracts';
import type { CachedAppearance } from './queries';

export const PRIMARY_COLOR_HEX: Record<PrimaryColor, string> = {
  red: '#e03131',
  pink: '#d6336c',
  grape: '#9c36b5',
  violet: '#6741d9',
  indigo: '#3b5bdb',
  blue: '#1971c2',
  cyan: '#0c8599',
  teal: '#099268',
  green: '#2f9e44',
  lime: '#66a80f',
  yellow: '#f08c00',
  orange: '#e8590c',
};

const ACCENTS = PRIMARY_COLOR_HEX;

const RADIUS: Record<ThemePreset, string> = {
  classic: '0.5rem',
  warm: '0.75rem',
  cool: '0.25rem',
  tinted: '0.5rem',
};

function resolveMode(mode: CachedAppearance['theme']): 'light' | 'dark' {
  if (mode === 'light' || mode === 'dark') return mode;
  if (typeof window === 'undefined') return 'light';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function applyAppearance(appearance: Pick<CachedAppearance, 'theme' | 'primaryColor' | 'themePreset'>): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const mode = resolveMode(appearance.theme);
  root.dataset.theme = mode;
  root.classList.toggle('dark', mode === 'dark');
  root.classList.toggle('light', mode === 'light');
  root.dataset.preset = appearance.themePreset;
  root.style.colorScheme = mode;
  root.style.setProperty('--accent', ACCENTS[appearance.primaryColor] ?? ACCENTS.grape);
  root.style.setProperty('--accent-foreground', '#ffffff');
  root.style.setProperty('--radius', RADIUS[appearance.themePreset] ?? RADIUS.classic);
}

export function watchAppearanceTheme(mode: CachedAppearance['theme'], apply: () => void): () => void {
  if (mode !== 'auto' || typeof window === 'undefined') return () => undefined;
  const media = window.matchMedia('(prefers-color-scheme: dark)');
  const listener = () => apply();
  media.addEventListener('change', listener);
  return () => media.removeEventListener('change', listener);
}
