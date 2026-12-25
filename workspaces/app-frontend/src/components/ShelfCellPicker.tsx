import { Alert, Button, Group, Loader, Paper, Text } from '@mantine/core';
import { useQuery } from '@tanstack/react-query';
import { Fragment } from 'react';
import { get } from '../lib/api';
import { useI18n } from '../lib/i18n';
import type { ShelfDetail, ShelfListItem } from '../lib/types';
import { Check, Plus, Wine } from './ui/icon';

export interface ShelfCell {
  row: number;
  col: number;
}

interface ShelfCellPickerProps {
  shelf: ShelfListItem;
  bottleId?: string;
  value: ShelfCell | null;
  onChange: (cell: ShelfCell | null) => void;
}

export function ShelfCellPicker({ shelf, bottleId, value, onChange }: ShelfCellPickerProps) {
  const { t } = useI18n();
  const detail = useQuery({
    queryKey: ['shelf', shelf.id],
    queryFn: () => get<{ shelf: ShelfDetail }>(`/api/shelves/${shelf.id}`).then((result) => result.shelf),
  });

  if (detail.isLoading) {
    return (
      <Group justify='center' p='sm'>
        <Loader size='sm' />
      </Group>
    );
  }
  if (detail.isError) {
    return <Alert color='red'>{t('errors.generic')}</Alert>;
  }

  const occupied = new Map<string, string>();
  for (const bottle of detail.data?.bottles ?? []) {
    if (bottle.id === bottleId) continue;
    if (bottle.rowIndex == null || bottle.colIndex == null) continue;
    occupied.set(`${bottle.rowIndex}:${bottle.colIndex}`, `${bottle.wineName} · ${bottle.year}`);
  }

  const displayRows = shelf.transpose ? shelf.cols : shelf.rows;
  const displayCols = shelf.transpose ? shelf.rows : shelf.cols;
  const rowTitle = (index: number) =>
    shelf.transpose
      ? shelf.colLabels[index]?.trim() || t('shelves.colN', { n: index + 1 })
      : shelf.rowLabels[index]?.trim() || t('shelves.rowN', { n: index + 1 });
  const colTitle = (index: number) =>
    shelf.transpose
      ? shelf.rowLabels[index]?.trim() || t('shelves.rowN', { n: index + 1 })
      : shelf.colLabels[index]?.trim() || t('shelves.colN', { n: index + 1 });

  return (
    <div>
      <div style={{ overflowX: 'auto', paddingBottom: 4 }}>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: `minmax(84px, auto) repeat(${displayCols}, minmax(44px, 1fr))`,
            gap: 4,
            minWidth: displayCols * 48 + 92,
          }}
        >
          <div />
          {Array.from({ length: displayCols }, (_, col) => (
            <Text key={col} size='xs' c='dimmed' ta='center' truncate title={colTitle(col)}>
              {colTitle(col)}
            </Text>
          ))}
          {Array.from({ length: displayRows }, (_, displayRow) => (
            <Fragment key={displayRow}>
              <Text size='xs' c='dimmed' px={4} truncate title={rowTitle(displayRow)} style={{ alignSelf: 'center' }}>
                {rowTitle(displayRow)}
              </Text>
              {Array.from({ length: displayCols }, (_, displayCol) => {
                const row = shelf.transpose ? displayCol : displayRow;
                const col = shelf.transpose ? displayRow : displayCol;
                const key = `${row}:${col}`;
                const occupiedLabel = occupied.get(key);
                const selected = value?.row === row && value?.col === col;
                return (
                  <Paper
                    key={key}
                    component='button'
                    type='button'
                    className='shelf-picker-cell'
                    data-selected={selected || undefined}
                    data-occupied={Boolean(occupiedLabel) || undefined}
                    disabled={Boolean(occupiedLabel)}
                    title={occupiedLabel ?? `${rowTitle(displayRow)} · ${colTitle(displayCol)}`}
                    aria-label={occupiedLabel ?? `${rowTitle(displayRow)} · ${colTitle(displayCol)}`}
                    onClick={() => onChange(selected ? null : { row, col })}
                  >
                    {occupiedLabel ? (
                      <Wine size={14} opacity={0.45} />
                    ) : selected ? (
                      <Check size={16} />
                    ) : (
                      <Plus size={14} opacity={0.35} />
                    )}
                  </Paper>
                );
              })}
            </Fragment>
          ))}
        </div>
      </div>
      <Button
        mt='xs'
        size='xs'
        variant={value === null ? 'light' : 'subtle'}
        aria-pressed={value === null}
        onClick={() => onChange(null)}
      >
        {t('shelves.noCell')}
      </Button>
    </div>
  );
}
