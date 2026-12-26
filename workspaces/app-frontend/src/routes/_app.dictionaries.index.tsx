import { DICTIONARY_KINDS } from '@stassiewine/contracts';
import { useQuery } from '@tanstack/react-query';
import { createFileRoute, Link } from '@tanstack/react-router';
import { Alert, Badge, Group, NavLink, Stack, Text, ThemeIcon } from '@ui/core';
import { KIND_DEFAULTS, KIND_ICONS } from '../components/dictionaryMeta';
import { PageHeader } from '../components/PageHeader';
import { DictionariesPageSkeleton } from '../components/PageSkeletons';
import { ChevronRight } from '../components/ui/icon';
import { get } from '../lib/api';
import { useI18n } from '../lib/i18n';
import type { MessageKey } from '../lib/messages';
import type { DictionaryItem } from '../lib/types';

export const Route = createFileRoute('/_app/dictionaries/')({
  component: DictionariesPage,
});

function DictionariesPage() {
  const { t } = useI18n();
  const dictionaries = useQuery({
    queryKey: ['dictionaries'],
    queryFn: () => get<{ items: DictionaryItem[] }>('/api/dictionaries').then((result) => result.items),
  });

  return (
    <Stack gap='lg' w='100%'>
      <PageHeader title={t('dict.title')} />
      {!dictionaries.isLoading && (
        <Stack gap='xs'>
          {DICTIONARY_KINDS.map((item) => {
            const Icon = KIND_ICONS[item];
            const count = dictionaries.data?.filter((entry) => entry.kind === item).length;
            return (
              <NavLink
                key={item}
                component={Link as any}
                to='/dictionaries/$kind'
                params={{ kind: item }}
                label={
                  <Text fw={600} size='sm'>
                    {t(KIND_DEFAULTS[item] as MessageKey)}
                  </Text>
                }
                leftSection={
                  <ThemeIcon variant='light' size={36} radius='md'>
                    <Icon size={18} />
                  </ThemeIcon>
                }
                rightSection={
                  <Group gap={6} wrap='nowrap'>
                    {count != null && (
                      <Badge variant='light' tt='none'>
                        {count}
                      </Badge>
                    )}
                    <ChevronRight size={16} color='var(--muted)' />
                  </Group>
                }
                style={{
                  border: '1px solid var(--border)',
                  borderRadius: 'var(--radius)',
                  paddingTop: 10,
                  paddingBottom: 10,
                }}
              />
            );
          })}
        </Stack>
      )}
      {dictionaries.isLoading && <DictionariesPageSkeleton />}
      {dictionaries.isError && <Alert color='red'>{t('errors.generic')}</Alert>}
    </Stack>
  );
}
