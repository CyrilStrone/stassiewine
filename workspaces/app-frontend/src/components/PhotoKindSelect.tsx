import type { PhotoKind } from '@stassiewine/contracts';
import { photoKindLabel } from '../lib/format';
import { useI18n } from '../lib/i18n';
import { AdaptiveSelect } from './AdaptiveSelect';

interface PhotoKindSelectProps {
  kinds: readonly PhotoKind[];
  value: PhotoKind;
  onChange: (kind: PhotoKind) => void;
  label?: string;
  ariaLabel?: string;
  disabled?: boolean;
}

/**
 * Выбор типа фото. Для винтажа доступен только один тип — тогда контрол не показывается.
 */
export function PhotoKindSelect({ kinds, value, onChange, label, ariaLabel, disabled }: PhotoKindSelectProps) {
  const { t, locale } = useI18n();
  if (kinds.length <= 1) return null;
  return (
    <AdaptiveSelect
      label={label}
      aria-label={ariaLabel ?? label ?? t('wineDetail.photoKind')}
      data={kinds.map((kind) => ({ value: kind, label: photoKindLabel(kind, locale) }))}
      value={value}
      onChange={(next) => next && onChange(next as PhotoKind)}
      allowDeselect={false}
      disabled={disabled}
    />
  );
}
