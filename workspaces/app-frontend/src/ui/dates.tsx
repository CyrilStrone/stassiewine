import { Calendar, DateField, DatePicker, Description, Label } from '@heroui/react';
import { parseDate } from '@internationalized/date';
import { I18nProvider as AriaI18nProvider } from 'react-aria-components';
import { CalendarDays, X } from '../components/ui/icon';
import { useI18n } from '../lib/i18n';
import { type AnyProps, cn, splitProps } from './core';

function toCalendarDate(value: unknown) {
  if (!value) return undefined;
  const text = value instanceof Date ? value.toISOString().slice(0, 10) : String(value).slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return undefined;
  try {
    return parseDate(text);
  } catch {
    return undefined;
  }
}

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
    disabled,
    className,
    style,
    id,
    ...raw
  } = props;
  void valueFormat;
  void id;
  const { locale, t } = useI18n();
  const [rest, styleProps] = splitProps(raw);
  const calValue = toCalendarDate(value);
  const minValue = toCalendarDate(minDate);
  const maxValue = toCalendarDate(maxDate);
  return (
    <div className={cn('flex w-full min-w-0 flex-col gap-1', className)} style={{ ...style, ...styleProps }}>
      <AriaI18nProvider locale={locale}>
        <DatePicker
          {...(rest as any)}
          value={calValue ?? null}
          onChange={(next) => onChange?.(next ? next.toString() : null)}
          minValue={minValue}
          maxValue={maxValue}
          isDisabled={Boolean(disabled)}
          isRequired={Boolean(required || withAsterisk)}
          isInvalid={Boolean(error)}
          granularity='day'
          className='w-full'
        >
          {label !== undefined && <Label isRequired={Boolean(required || withAsterisk)}>{label}</Label>}
          <DateField.Group fullWidth>
            <DateField.Input>{(segment) => <DateField.Segment segment={segment} />}</DateField.Input>
            <DateField.Suffix>
              <div className='date-input-actions'>
                {clearable && calValue && (
                  <button
                    type='button'
                    aria-label={t('common.clear')}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => onChange?.(null)}
                    className='date-input-icon-button'
                  >
                    <X size={16} />
                  </button>
                )}
                <DatePicker.Trigger>
                  <DatePicker.TriggerIndicator>
                    <CalendarDays size={16} />
                  </DatePicker.TriggerIndicator>
                </DatePicker.Trigger>
              </div>
            </DateField.Suffix>
          </DateField.Group>
          {description && <Description>{description}</Description>}
          {error && <div className='text-xs text-[var(--danger)]'>{error}</div>}
          <DatePicker.Popover>
            <Calendar aria-label={typeof label === 'string' ? label : 'Date'}>
              <Calendar.Header>
                <Calendar.YearPickerTrigger>
                  <Calendar.YearPickerTriggerHeading />
                  <Calendar.YearPickerTriggerIndicator />
                </Calendar.YearPickerTrigger>
                <Calendar.NavButton slot='previous' />
                <Calendar.NavButton slot='next' />
              </Calendar.Header>
              <Calendar.Grid>
                <Calendar.GridHeader>{(day) => <Calendar.HeaderCell>{day}</Calendar.HeaderCell>}</Calendar.GridHeader>
                <Calendar.GridBody>{(date) => <Calendar.Cell date={date} />}</Calendar.GridBody>
              </Calendar.Grid>
              <Calendar.YearPickerGrid>
                <Calendar.YearPickerGridBody>
                  {({ year }) => <Calendar.YearPickerCell year={year} />}
                </Calendar.YearPickerGridBody>
              </Calendar.YearPickerGrid>
            </Calendar>
          </DatePicker.Popover>
        </DatePicker>
      </AriaI18nProvider>
    </div>
  );
}
