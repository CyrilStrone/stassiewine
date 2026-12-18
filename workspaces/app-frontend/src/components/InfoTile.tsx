import { Stack, Text } from '@mantine/core';
import type { ReactNode } from 'react';

/** Компактная плитка «подпись → значение» для карточек и сеток характеристик. */
export function InfoTile({ label, value }: { label: ReactNode; value: ReactNode }) {
  return (
    <Stack gap={2} miw={0}>
      <Text size='xs' c='dimmed' lh={1.3}>
        {label}
      </Text>
      <Text size='sm' fw={600} lh={1.35} style={{ overflowWrap: 'anywhere' }}>
        {value ?? '—'}
      </Text>
    </Stack>
  );
}
