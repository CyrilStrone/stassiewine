import type { DictionaryKind } from '@stassiewine/contracts';
import { countryName } from '../lib/countries';
import type { DictionaryItem } from '../lib/types';
import { Archive, GlassWater, Globe2, Grape, MapPin, Sparkles } from './ui/icon';

export const KIND_DEFAULTS: Record<DictionaryKind, string> = {
  grape: 'dict.grape',
  region: 'dict.region',
  appellation: 'dict.appellation',
  vineyard: 'dict.vineyard',
  food: 'dict.food',
  attribute: 'dict.attribute',
  source: 'dict.source',
};

export const KIND_ICONS: Record<DictionaryKind, typeof Grape> = {
  grape: Grape,
  region: Globe2,
  appellation: MapPin,
  vineyard: MapPin,
  food: GlassWater,
  attribute: Sparkles,
  source: Archive,
};

export function metadataLine(item: DictionaryItem, kind: DictionaryKind, locale: 'ru' | 'en'): string | null {
  const parts: string[] = [];
  if ((kind === 'region' || kind === 'vineyard') && item.countryCode) parts.push(countryName(item.countryCode, locale));
  if ((kind === 'appellation' || kind === 'vineyard') && item.region) parts.push(item.region);
  if (kind === 'vineyard' && item.website) parts.push(item.website);
  return parts.length > 0 ? parts.join(' · ') : null;
}
