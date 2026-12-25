import { Combobox, Group, TextInput, useCombobox } from '@mantine/core';
import { type CSSProperties, type ReactNode, useState } from 'react';
import { ChevronDown } from '../ui/icon';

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
  const [search, setSearch] = useState('');
  const combobox = useCombobox({
    onDropdownOpen: () => {
      combobox.focusSearchInput();
    },
    onDropdownClose: () => {
      combobox.resetSelectedOption();
      setSearch('');
    },
  });

  const selectedLabel = options.find((option) => option.value === value)?.label ?? value ?? '';
  const query = search.trim().toLowerCase().replaceAll('ё', 'е');
  const filtered = query
    ? options.filter((option) =>
        `${option.label} ${option.value} ${option.keywords ?? ''}`.toLowerCase().replaceAll('ё', 'е').includes(query),
      )
    : options;

  return (
    <div style={style}>
      <Combobox
        store={combobox}
        position='bottom-start'
        width='target'
        withinPortal
        shadow='md'
        disabled={disabled}
        onOptionSubmit={(next) => {
          if (next !== value) onChange(next);
          combobox.closeDropdown();
        }}
      >
        <Combobox.Target targetType='input'>
          <TextInput
            label={label}
            value={selectedLabel}
            placeholder={placeholder}
            readOnly
            disabled={disabled}
            leftSection={leftSection}
            rightSection={<ChevronDown size={16} />}
            rightSectionPointerEvents='none'
            styles={{ input: { cursor: disabled ? 'not-allowed' : 'pointer' } }}
            onClick={() => {
              if (!disabled) combobox.toggleDropdown();
            }}
          />
        </Combobox.Target>
        <Combobox.Dropdown>
          <Combobox.Search
            value={search}
            onChange={(event) => {
              setSearch(event.currentTarget.value);
              combobox.updateSelectedOptionIndex('active');
            }}
            placeholder={searchPlaceholder ?? placeholder}
            mb={6}
          />
          <Combobox.Options mah={280} style={{ overflowY: 'auto' }}>
            {filtered.map((option) => (
              <Combobox.Option key={option.value} value={option.value} active={option.value === value}>
                <Group justify='space-between' gap='xs' wrap='nowrap'>
                  <span>{option.label}</span>
                  {renderOptionRight?.(option)}
                </Group>
              </Combobox.Option>
            ))}
            {filtered.length === 0 && <Combobox.Empty>{nothingFoundMessage}</Combobox.Empty>}
          </Combobox.Options>
        </Combobox.Dropdown>
      </Combobox>
    </div>
  );
}
