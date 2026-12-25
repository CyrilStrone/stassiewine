import { Select, type SelectProps } from '@ui/core';

type SelectData = Array<string | { value: string; label?: string; disabled?: boolean }>;

export interface AdaptiveSelectProps extends Omit<SelectProps, 'data' | 'value' | 'onChange'> {
  data: SelectData;
  value?: string | null;
  onChange?: (value: string | null) => void;
}

/**
 * Обёртка над общим Select: на всех устройствах использует один и тот же кастомный
 * выпадающий список (на мобилке он рендерится через портал и не обрезается модалками).
 */
export function AdaptiveSelect({
  data,
  value,
  onChange,
  searchable,
  clearable,
  comboboxProps,
  nothingFoundMessage,
  allowDeselect,
  renderOption,
  ...rest
}: AdaptiveSelectProps) {
  return (
    <Select
      {...rest}
      autoComplete='off'
      data={data as SelectProps['data']}
      value={value ?? null}
      onChange={(next: string | null) => onChange?.(next)}
      searchable={searchable}
      clearable={clearable}
      comboboxProps={comboboxProps}
      nothingFoundMessage={nothingFoundMessage}
      allowDeselect={allowDeselect}
      renderOption={renderOption}
    />
  );
}
