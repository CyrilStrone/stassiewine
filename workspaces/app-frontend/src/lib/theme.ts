import {
  createTheme,
  DEFAULT_THEME,
  darkColdColors,
  darkColors,
  darkWarmColors,
  grayColdColors,
  grayWarmColors,
  type MantineThemeOverride,
  tintColors,
} from '@mantine/core';
import type { PrimaryColor, ThemePreset } from '@stassiewine/contracts';

/**
 * Стили темы на токенах Mantine 10: нейтральные палитры, поверхности и скругления.
 * Основной цвет (primaryColor) выбирается отдельно и не перезаписывается пресетом.
 */
export function createAppTheme(primaryColor: PrimaryColor, preset: ThemePreset): MantineThemeOverride {
  switch (preset) {
    case 'warm':
      return createTheme({
        primaryColor,
        defaultRadius: 'lg',
        colors: { gray: grayWarmColors, dark: darkWarmColors },
        surfaces: { light: { page: 'var(--mantine-color-gray-1)' } },
      });
    case 'cool':
      return createTheme({
        primaryColor,
        defaultRadius: 'sm',
        colors: { gray: grayColdColors, dark: darkColdColors },
        surfaces: { light: { page: 'var(--mantine-color-gray-0)' } },
      });
    case 'tinted': {
      const tint = DEFAULT_THEME.colors[primaryColor][6];
      return createTheme({
        primaryColor,
        defaultRadius: 'md',
        colors: { dark: tintColors(darkColors, tint, 0.18) },
      });
    }
    default:
      return createTheme({
        primaryColor,
        defaultRadius: 'md',
      });
  }
}
