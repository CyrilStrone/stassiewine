import { useId } from 'react';
import { type AnyProps, cn, splitProps } from './core';

export function DateInput(props: AnyProps) {
  const {
    label,
    description,
    error,
    required,
    withAsterisk,
    clearable,
    valueFormat,
    value,
    onChange,
    minDate,
    maxDate,
    className,
    style,
    id,
    ...raw
  } = props;
  const [rest, inputStyle] = splitProps(raw);
  const autoId = useId();
  const inputId = id ?? autoId;
  const min = minDate instanceof Date ? minDate.toISOString().slice(0, 10) : minDate ? String(minDate) : undefined;
  const max = maxDate instanceof Date ? maxDate.toISOString().slice(0, 10) : maxDate ? String(maxDate) : undefined;
  const displayValue = value instanceof Date ? value.toISOString().slice(0, 10) : (value ?? '');
  return (
    <div className={cn('flex w-full min-w-0 flex-col gap-1', className)} style={style}>
      {label !== undefined && (
        <label htmlFor={inputId} className='text-sm font-medium text-[var(--foreground)]'>
          {label}
          {(required || withAsterisk) && <span className='text-[var(--danger)]'> *</span>}
        </label>
      )}
      <div className='relative flex items-center'>
        <input
          {...rest}
          id={inputId}
          type='date'
          value={displayValue ?? ''}
          min={min}
          max={max}
          onChange={(event) => onChange?.(event.currentTarget.value || null)}
          className={cn('ui-input', clearable && displayValue && 'pr-9')}
          style={inputStyle}
        />
        {clearable && displayValue && (
          <button
            type='button'
            onClick={() => onChange?.(null)}
            className='absolute right-2 flex h-6 w-6 items-center justify-center rounded-md text-[var(--muted)] hover:bg-[var(--default)]'
            aria-label='Clear'
          >
            ✕
          </button>
        )}
      </div>
      {description && <div className='text-xs leading-snug text-[var(--muted)]'>{description}</div>}
      {error && <div className='text-xs text-[var(--danger)]'>{error}</div>}
    </div>
  );
}
