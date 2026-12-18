import { NumberInput, type NumberInputProps } from '@mantine/core';
import { useEffect, useRef, useState } from 'react';
import { parseNumberInputValue } from '../lib/numberInput';

type RawNumberValue = number | string;

export interface NumberFieldProps extends Omit<NumberInputProps, 'value' | 'defaultValue' | 'onChange'> {
  value: number | string | null | undefined;
  onChange: (value: number | null) => void;
}

/**
 * Обёртка над Mantine NumberInput, которая сохраняет промежуточный текст при вводе
 * дробного числа: при наборе "12." контролируемое значение не должно откатываться к 12
 * и терять точку. Наружу отдаётся уже распарсенное число (или null для пустого поля).
 */
export function NumberField({ value, onChange, ...props }: NumberFieldProps) {
  const external = parseNumberInputValue(value);
  const [raw, setRaw] = useState<RawNumberValue>(value ?? '');
  const lastExternal = useRef<number | null>(external);

  useEffect(() => {
    if (lastExternal.current === external) return;
    lastExternal.current = external;
    // Сохраняем "12." / "12,5", пока они означают то же число, но сбрасываем поле,
    // если родитель очистил или заменил значение извне (reset фильтров, смена записи).
    if (parseNumberInputValue(raw) !== external) {
      setRaw(value ?? '');
    }
  }, [external, raw, value]);

  return (
    <NumberInput
      {...props}
      value={raw}
      onChange={(next) => {
        const nextRaw = next ?? '';
        setRaw(nextRaw);
        const parsed = parseNumberInputValue(nextRaw);
        lastExternal.current = parsed;
        if (parsed !== external) onChange(parsed);
      }}
    />
  );
}
