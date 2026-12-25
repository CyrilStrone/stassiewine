import { HISTORY_EVENT_TYPES } from '@stassiewine/contracts';
import { useQuery } from '@tanstack/react-query';
import { createFileRoute } from '@tanstack/react-router';
import { Alert, Group, Loader, Paper, Stack, Text } from '@ui/core';
import { useState } from 'react';
import { AdaptiveSelect } from '../components/AdaptiveSelect';
import { HistoryFeed } from '../components/HistoryFeed';
import { PageHeader } from '../components/PageHeader';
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
    <Stack gap='lg' maw={880} w='100%'>
      <PageHeader title={t('history.title')} />

      <Group justify='space-between' align='center' gap='sm'>
        <AdaptiveSelect
          aria-label={t('history.allTypes')}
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
          w={{ base: '100%', xs: 260 }}
        />
        {history.data && (
          <Text size='sm' c='dimmed'>
            {t('history.total', { count: history.data.total })}
          </Text>
        )}
      </Group>

      {history.isLoading && (
        <Paper withBorder p='xl' radius='md'>
          <Group justify='center' gap='sm'>
            <Loader size='sm' />
            <Text c='dimmed'>{t('common.loading')}</Text>
          </Group>
        </Paper>
      )}
      {history.isError && <Alert color='red'>{t('errors.generic')}</Alert>}
      {history.data && (
        <Paper withBorder p={{ base: 'md', sm: 'lg' }} radius='md'>
          <HistoryFeed events={history.data.items} />
        </Paper>
      )}
    </Stack>
  );
}
