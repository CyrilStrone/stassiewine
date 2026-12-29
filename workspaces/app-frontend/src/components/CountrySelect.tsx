import { useMemo } from 'react';
import { COUNTRY_OPTIONS } from '../lib/countries';
import { useI18n } from '../lib/i18n';
import { AdaptiveSelect, type AdaptiveSelectProps } from './AdaptiveSelect';

interface CountrySelectProps extends Omit<AdaptiveSelectProps, 'data'> {
  value: string | null;
  onChange: (value: string | null) => void;
}

export function CountrySelect({ value, onChange, ...props }: CountrySelectProps) {
  const { locale, t } = useI18n();
  const data = useMemo(
    () =>
      COUNTRY_OPTIONS.map((country) => ({
        value: country.code,
        label: `${locale === 'en' ? country.en : country.ru} (${country.code})`,
      })),
    [locale],
  );
  return (
    <AdaptiveSelect
      data={data}
      value={value}
      onChange={(next) => onChange(next || null)}
      searchable
      clearable
      placeholder={t('wineForm.country')}
      nothingFoundMessage={t('common.nothingFound')}
      {...props}
    />
  );
}
