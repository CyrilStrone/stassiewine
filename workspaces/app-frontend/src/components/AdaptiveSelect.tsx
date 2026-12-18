import { NativeSelect, type NativeSelectProps, Select, type SelectProps } from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';

type SelectData = Array<string | { value: string; label?: string; disabled?: boolean }>;

export interface AdaptiveSelectProps extends Omit<SelectProps, 'data' | 'value' | 'onChange'> {
  data: SelectData;
  value?: string | null;
  onChange?: (value: string | null) => void;
}

/**
 * На мобилке открывает системный picker вместо кастомного выпадающего списка Mantine:
 * внутри модалок он не дёргает layout и не перекрывает поля на пол-экрана.
 * На десктопе остаётся обычный Select с поиском.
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
  const isMobile = useMediaQuery('(max-width: 48em)');
  const placeholder = rest.placeholder ? String(rest.placeholder) : null;

  if (isMobile) {
    const nativeData = [
      ...(clearable && placeholder ? [{ value: '', label: placeholder }] : []),
      ...data.map((item) =>
        typeof item === 'string'
          ? item
          : { value: item.value, label: item.label ?? item.value, disabled: item.disabled },
      ),
    ];
    return (
      <NativeSelect
        {...(rest as unknown as NativeSelectProps)}
        autoComplete='off'
        data={nativeData}
        value={value ?? ''}
        onChange={(event) => onChange?.(event.currentTarget.value || null)}
      />
    );
  }

  return (
    <Select
      {...rest}
      autoComplete='off'
      data={data as SelectProps['data']}
      value={value ?? null}
      onChange={(next) => onChange?.(next)}
      searchable={searchable}
      clearable={clearable}
      comboboxProps={comboboxProps}
      nothingFoundMessage={nothingFoundMessage}
      allowDeselect={allowDeselect}
      renderOption={renderOption}
    />
  );
}
