/**
 * Mantine NumberInput отдаёт в onChange число или промежуточную строку:
 * "12." / "12,5" / "" / "-" во время набора. Преобразовывать такое значение
 * в число прямо в onChange нельзя — поле потеряет точку/запятую.
 */
export function parseNumberInputValue(value: number | string | null | undefined): number | null {
  if (value == null || value === '') return null;
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  const normalized = value.trim().replace(',', '.');
  if (!normalized || normalized === '-' || normalized === '.' || normalized === '-.') return null;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : null;
}
