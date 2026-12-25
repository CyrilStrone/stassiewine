function detectedTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

export const DETECTED_TIMEZONE = detectedTimeZone();

function timeZoneOffsetLabel(zone: string): string {
  try {
    const parts = new Intl.DateTimeFormat('en-US', { timeZone: zone, timeZoneName: 'shortOffset' }).formatToParts(
      new Date(),
    );
    const name = parts.find((part) => part.type === 'timeZoneName')?.value?.replace('GMT', 'UTC') ?? '';
    return name && name !== zone ? ` (${name})` : '';
  } catch {
    return '';
  }
}

const localNameCache = new Map<string, string>();

/** Локализованное название пояса из Intl (например, «Москва, стандартное время») — для поиска. */
export function timezoneLocalName(zone: string, locale: string): string {
  const key = `${locale}:${zone}`;
  const cached = localNameCache.get(key);
  if (cached !== undefined) return cached;
  let name = '';
  try {
    const parts = new Intl.DateTimeFormat(locale, { timeZone: zone, timeZoneName: 'long' }).formatToParts(new Date());
    name = parts.find((part) => part.type === 'timeZoneName')?.value ?? '';
  } catch {
    name = '';
  }
  localNameCache.set(key, name);
  return name;
}

export const TIMEZONE_OPTIONS: Array<{ value: string; label: string }> = (() => {
  const intl = Intl as typeof Intl & { supportedValuesOf?: (key: 'timeZone') => string[] };
  const zones = intl.supportedValuesOf?.('timeZone') ?? [];
  const all = [...new Set(['UTC', ...zones])];
  return all
    .map((zone) => ({ value: zone, label: `${zone.replaceAll('_', ' ')}${timeZoneOffsetLabel(zone)}` }))
    .sort((a, b) => {
      if (a.value === 'UTC') return -1;
      if (b.value === 'UTC') return 1;
      return a.label.localeCompare(b.label);
    });
})();
