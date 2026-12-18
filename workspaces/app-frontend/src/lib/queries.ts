import { THEME_PRESETS, type ThemePreset } from '@stassiewine/contracts';
import { useQuery } from '@tanstack/react-query';
import { ApiError, get } from './api';
import type { User } from './types';

export const ME_QUERY_KEY = ['me'] as const;

export function useMe() {
  return useQuery({
    queryKey: ME_QUERY_KEY,
    queryFn: async (): Promise<User | null> => {
      try {
        const result = await get<{ user: User }>('/api/auth/me');
        return result.user;
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) return null;
        throw error;
      }
    },
    retry: false,
    staleTime: 30_000,
  });
}

const APPEARANCE_KEY = 'sw_appearance';

export interface CachedAppearance {
  theme: User['theme'];
  primaryColor: User['primaryColor'];
  themePreset: User['themePreset'];
  currency: User['currency'];
  gridColumns: User['gridColumns'];
  compactList: User['compactList'];
}

export function readCachedAppearance(): CachedAppearance {
  const fallback: CachedAppearance = {
    theme: 'auto',
    primaryColor: 'grape',
    themePreset: 'classic',
    currency: 'RUB',
    gridColumns: null,
    compactList: false,
  };
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(APPEARANCE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<CachedAppearance>;
    return {
      theme: parsed.theme === 'light' || parsed.theme === 'dark' || parsed.theme === 'auto' ? parsed.theme : 'auto',
      primaryColor: (parsed.primaryColor as CachedAppearance['primaryColor']) ?? 'grape',
      themePreset: THEME_PRESETS.includes(parsed.themePreset as ThemePreset)
        ? (parsed.themePreset as ThemePreset)
        : 'classic',
      currency: parsed.currency ?? 'RUB',
      gridColumns: parsed.gridColumns ?? null,
      compactList: Boolean(parsed.compactList),
    };
  } catch {
    return fallback;
  }
}

export function writeCachedAppearance(
  user: Pick<User, 'theme' | 'primaryColor' | 'themePreset' | 'currency' | 'gridColumns' | 'compactList'>,
) {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(
    APPEARANCE_KEY,
    JSON.stringify({
      theme: user.theme,
      primaryColor: user.primaryColor,
      themePreset: user.themePreset,
      currency: user.currency,
      gridColumns: user.gridColumns,
      compactList: user.compactList,
    }),
  );
}
