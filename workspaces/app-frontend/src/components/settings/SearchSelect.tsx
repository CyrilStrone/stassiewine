import { Group, Select } from '@ui/core';
import type { CSSProperties, ReactNode } from 'react';

export interface SearchSelectOption {
  value: string;
  label: string;
  keywords?: string;
}

interface SearchSelectProps {
  label: string;
  placeholder?: string;
  searchPlaceholder?: string;
  nothingFoundMessage: string;
  value: string | null;
  options: SearchSelectOption[];
  onChange: (value: string) => void;
  disabled?: boolean;
  leftSection?: ReactNode;
  renderOptionRight?: (option: SearchSelectOption) => ReactNode;
  style?: CSSProperties;
}

export function SearchSelect({
  label,
  placeholder,
  searchPlaceholder,
  nothingFoundMessage,
  value,
  options,
  onChange,
  disabled,
  leftSection,
  renderOptionRight,
  style,
}: SearchSelectProps) {
  return (
    <Select
      label={label}
      data={options.map((option) => ({ value: option.value, label: option.label }))}
      value={value}
      onChange={(next: string | null) => {
        if (next) onChange(next);
      }}
      placeholder={searchPlaceholder ?? placeholder}
      searchable
      disabled={disabled}
      leftSection={leftSection}
      nothingFoundMessage={nothingFoundMessage}
      allowDeselect={false}
      style={style}
      renderOption={({ option, checked }: any) => (
        <Group justify='space-between' gap='xs' wrap='nowrap' className='w-full'>
          <span className='min-w-0 flex-1 truncate'>{option.label}</span>
          {checked && <span className='text-[var(--accent)]'>✓</span>}
          {renderOptionRight?.({
            value: option.value,
            label: option.label,
          })}
        </Group>
      )}
    />
  );
}
