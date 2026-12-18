export function dateInTimeZone(date: Date, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(date);
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

export function addDays(dateOnly: string, days: number): string {
  const [year, month, day] = dateOnly.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
}

export function asBool(value: unknown): boolean {
  return value === true || value === 1;
}

export function toNumber(value: unknown): number | null {
  if (value == null) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

/** Разделитель для group_concat в SQLite (unit separator — не встречается в названиях). */
export const SQL_LIST_SEPARATOR = '\u001f';

export function splitSqlList(value: string | null | undefined): string[] {
  if (!value) return [];
  return value.split(SQL_LIST_SEPARATOR).filter((item) => item.length > 0);
}

export function parseJsonArray<T>(value: unknown, fallback: T[]): T[] {
  if (typeof value !== 'string') return fallback;
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? (parsed as T[]) : fallback;
  } catch {
    return fallback;
  }
}
