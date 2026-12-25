import {
  CURRENCIES,
  type Currency,
  type Locale,
  MANTINE_PRIMARY_COLORS,
  type PrimaryColor,
  THEME_MODES,
  THEME_PRESETS,
  type ThemeMode,
  type ThemePreset,
} from '@stassiewine/contracts';
import { ColorSwatch, Group, Select, SimpleGrid, Switch } from '@ui/core';
import { useI18n } from '../../lib/i18n';
import type { MessageKey } from '../../lib/messages';
import { PRIMARY_COLOR_HEX } from '../../lib/theme';
import { AdaptiveSelect } from '../AdaptiveSelect';
import { Check, Palette } from '../ui/icon';
import { SettingsSection } from './SettingsSection';
import { useSettings } from './useSettings';

export function AppearanceSettings() {
  const { t, locale } = useI18n();
  const { user, apply } = useSettings();

  const colorOptions = MANTINE_PRIMARY_COLORS.map((color) => ({
    value: color,
    label: t(`settings.colors.${color}` as MessageKey),
  }));
  const gridOptions = [
    { value: 'auto', label: t('settings.auto') },
    ...[1, 2, 3, 4, 5, 6].map((value) => ({ value: String(value), label: String(value) })),
  ];

  return (
    <SettingsSection icon={<Palette size={20} />} title={t('settings.preferences')}>
      <SimpleGrid cols={{ base: 1, sm: 2 }} spacing='sm'>
        <AdaptiveSelect
          label={t('settings.locale')}
          data={[
            { value: 'ru', label: t('language.ru') },
            { value: 'en', label: t('language.en') },
          ]}
          value={locale}
          onChange={(value) => value && apply({ locale: value as Locale })}
          allowDeselect={false}
        />
        <AdaptiveSelect
          label={t('settings.currency')}
          data={CURRENCIES.map((currency) => ({ value: currency, label: currency }))}
          value={user.currency}
          onChange={(value) => value && apply({ currency: value as Currency })}
          allowDeselect={false}
        />
        <AdaptiveSelect
          label={t('settings.theme')}
          data={THEME_MODES.map((mode) => ({ value: mode, label: t(`settings.theme.${mode}` as MessageKey) }))}
          value={user.theme}
          onChange={(value) => value && apply({ theme: value as ThemeMode })}
          allowDeselect={false}
        />
        <AdaptiveSelect
          label={t('settings.themePreset')}
          data={THEME_PRESETS.map((preset) => ({
            value: preset,
            label: t(`settings.themePreset.${preset}` as MessageKey),
          }))}
          value={user.themePreset}
          onChange={(value) => value && apply({ themePreset: value as ThemePreset })}
          allowDeselect={false}
        />
        <Select
          label={t('settings.primaryColor')}
          leftSection={<ColorSwatch color={PRIMARY_COLOR_HEX[user.primaryColor]} size={16} />}
          data={colorOptions}
          value={user.primaryColor}
          onChange={(value) => value && apply({ primaryColor: value as PrimaryColor })}
          allowDeselect={false}
          renderOption={({ option, checked }) => (
            <Group justify='space-between' gap='xs' wrap='nowrap' w='100%'>
              <span style={{ fontWeight: checked ? 600 : undefined }}>{option.label}</span>
              <Group gap='xs' wrap='nowrap'>
                {checked && <Check size={16} />}
                <ColorSwatch color={PRIMARY_COLOR_HEX[option.value as PrimaryColor]} size={16} />
              </Group>
            </Group>
          )}
        />
        <AdaptiveSelect
          label={t('settings.gridColumns')}
          data={gridOptions}
          value={user.gridColumns ? String(user.gridColumns) : 'auto'}
          onChange={(value) => apply({ gridColumns: !value || value === 'auto' ? null : Number(value) })}
          allowDeselect={false}
        />
      </SimpleGrid>
      <Switch
        label={t('settings.compactList')}
        checked={user.compactList}
        onChange={(event) => apply({ compactList: event.currentTarget.checked })}
      />
    </SettingsSection>
  );
}
