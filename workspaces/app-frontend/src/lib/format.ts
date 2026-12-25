import type { BottleStatus, Currency, Locale, PhotoKind, Sweetness, WineType } from '@stassiewine/contracts';
import en from '../locales/en.json';
import ru from '../locales/ru.json';

export function formatMoney(value: number | null | undefined, currency: Currency, locale: Locale): string {
  if (value == null) return '—';
  const intlLocale = locale === 'en' ? 'en-US' : 'ru-RU';
  return new Intl.NumberFormat(intlLocale, {
    style: 'currency',
    currency,
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatNumber(value: number | null | undefined, locale: Locale, digits = 1): string {
  if (value == null) return '—';
  return new Intl.NumberFormat(locale === 'en' ? 'en-US' : 'ru-RU', { maximumFractionDigits: digits }).format(value);
}

export function formatDateTime(iso: string, locale: Locale): string {
  try {
    return new Intl.DateTimeFormat(locale === 'en' ? 'en-US' : 'ru-RU', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function formatDate(dateOnly: string | null, locale: Locale): string {
  if (!dateOnly) return '—';
  try {
    return new Intl.DateTimeFormat(locale === 'en' ? 'en-US' : 'ru-RU', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(new Date(`${dateOnly}T00:00:00Z`));
  } catch {
    return dateOnly;
  }
}

function lookup(locale: Locale, key: string): string {
  const dictionary = (locale === 'en' ? en : ru) as Record<string, string>;
  return dictionary[key] ?? key;
}

export function wineTypeLabel(type: WineType, locale: Locale): string {
  return lookup(locale, `wine.type.${type}`);
}

export function sweetnessLabel(sweetness: Sweetness, locale: Locale): string {
  return lookup(locale, `wine.sweetness.${sweetness}`);
}

export function bottleStatusLabel(status: BottleStatus, locale: Locale): string {
  return lookup(locale, `bottle.status.${status}`);
}

export function photoKindLabel(kind: PhotoKind, locale: Locale): string {
  return lookup(locale, `photo.kind.${kind}`);
}

export function formatVolume(volumeMl: number | null | undefined, locale: Locale): string {
  if (volumeMl == null) return '-';
  return new Intl.NumberFormat(locale === 'en' ? 'en-US' : 'ru-RU', {
    style: 'unit',
    unit: 'milliliter',
    unitDisplay: 'short',
  }).format(volumeMl);
}
