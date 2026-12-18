import { Alert, Group, Loader, Paper, Select, Stack, Text, Title } from '@mantine/core';
import { HISTORY_EVENT_TYPES } from '@stassiewine/contracts';
import { useQuery } from '@tanstack/react-query';
import { createFileRoute } from '@tanstack/react-router';
import { useState } from 'react';
import { HistoryFeed } from '../components/HistoryFeed';
import { get, withQuery } from '../lib/api';
import { useI18n } from '../lib/i18n';
import type { MessageKey } from '../lib/messages';
import type { HistoryEvent } from '../lib/types';

export const Route = createFileRoute('/_app/history')({
  component: HistoryPage,
});

function HistoryPage() {
  const { t } = useI18n();
  const [type, setType] = useState<string | null>(null);
  const history = useQuery({
    queryKey: ['history', type],
    queryFn: () =>
      get<{ items: HistoryEvent[]; total: number }>(withQuery('/api/history', { type: type ?? undefined, limit: 200 })),
  });

  return (
    <Stack gap='lg'>
      <Group justify='space-between' align='center' wrap='wrap'>
        <Title order={2}>{t('history.title')}</Title>
        <Select
          data={[
            { value: '', label: t('history.allTypes') },
            ...HISTORY_EVENT_TYPES.map((eventType) => ({
              value: eventType,
              label: t(`event.${eventType}` as MessageKey),
            })),
          ]}
          value={type ?? ''}
          onChange={(value) => setType(value || null)}
          allowDeselect={false}
          w={240}
        />
      </Group>

      {history.isLoading && (
        <Group justify='center' p='xl'>
          <Loader />
        </Group>
      )}
      {history.isError && <Alert color='red'>{t('errors.generic')}</Alert>}
      {history.data && (
        <Paper withBorder p='lg' radius='md'>
          <Stack gap='md'>
            <Text size='sm' c='dimmed'>
              {t('history.total', { count: history.data.total })}
            </Text>
            <HistoryFeed events={history.data.items} />
          </Stack>
        </Paper>
      )}
    </Stack>
  );
}
