import { DICTIONARY_KINDS, type DictionaryKind } from '@stassiewine/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createFileRoute, notFound } from '@tanstack/react-router';
import { ActionIcon, Alert, Button, Card, Group, Stack, Text } from '@ui/core';
import { modals } from '@ui/modals';
import { useState } from 'react';
import { DictionaryFormModal } from '../components/DictionaryFormModal';
import { KIND_DEFAULTS, KIND_ICONS, metadataLine } from '../components/dictionaryMeta';
import { PageHeader } from '../components/PageHeader';
import { DictionaryKindSkeleton } from '../components/PageSkeletons';
import { StateView } from '../components/StateView';
import { Pencil, Plus, Trash2 } from '../components/ui/icon';
import { del, get } from '../lib/api';
import { useI18n } from '../lib/i18n';
import type { MessageKey } from '../lib/messages';
import type { DictionaryItem } from '../lib/types';
import { showError, showSuccess } from '../lib/ui';

export const Route = createFileRoute('/_app/dictionaries/$kind')({
  beforeLoad: ({ params }) => {
    if (!DICTIONARY_KINDS.includes(params.kind as DictionaryKind)) throw notFound();
  },
  component: DictionaryKindPage,
});

function DictionaryKindPage() {
  const { t, locale } = useI18n();
  const queryClient = useQueryClient();
  const { kind: kindParam } = Route.useParams();
  const kind = kindParam as DictionaryKind;
  const [modal, setModal] = useState<{ opened: boolean; item: DictionaryItem | null }>({ opened: false, item: null });

  const dictionaries = useQuery({
    queryKey: ['dictionaries'],
    queryFn: () => get<{ items: DictionaryItem[] }>('/api/dictionaries').then((result) => result.items),
  });

  const remove = useMutation({
    mutationFn: (id: string) => del(`/api/dictionaries/${id}`),
    onSuccess: async () => {
      showSuccess(t('common.deleted'));
      await queryClient.invalidateQueries({ queryKey: ['dictionaries'] });
      await queryClient.invalidateQueries({ queryKey: ['wine'] });
      await queryClient.invalidateQueries({ queryKey: ['wines'] });
    },
    onError: (error) => showError(error, t('errors.generic')),
  });

  const confirmDelete = (item: DictionaryItem) => {
    modals.openConfirmModal({
      title: t('common.delete'),
      children: <Text size='sm'>{t('dict.deleteConfirm', { name: item.name })}</Text>,
      labels: { confirm: t('common.delete'), cancel: t('common.cancel') },
      confirmProps: { color: 'red', variant: 'light' },
      onConfirm: () => remove.mutate(item.id),
    });
  };

  const items = (dictionaries.data ?? []).filter((item) => item.kind === kind);
  const kindLabel = t(KIND_DEFAULTS[kind] as MessageKey);
  const KindIcon = KIND_ICONS[kind];

  return (
    <Stack gap='lg' w='100%'>
      <PageHeader
        title={kindLabel}
        back={{ to: '/dictionaries', label: t('dict.title') }}
        actions={[
          {
            key: 'add',
            label: t('dict.add'),
            icon: <Plus size={18} />,
            primary: true,
            variant: 'filled',
            onClick: () => setModal({ opened: true, item: null }),
          },
        ]}
      />

      {dictionaries.isLoading && <DictionaryKindSkeleton />}
      {dictionaries.isError && <Alert color='red'>{t('errors.generic')}</Alert>}

      {dictionaries.data && items.length === 0 && (
        <StateView
          icon={<KindIcon size={26} />}
          title={t('dict.empty')}
          actions={
            <Button
              variant='light'
              leftSection={<Plus size={16} />}
              onClick={() => setModal({ opened: true, item: null })}
            >
              {t('dict.add')}
            </Button>
          }
        />
      )}

      {items.length > 0 && (
        <Card withBorder p='xs'>
          <div className='divide-y divide-[var(--border)]'>
            {items.map((item) => {
              const meta = metadataLine(item, kind, locale);
              return (
                <div key={item.id} className='px-2 py-3 first:pt-1 last:pb-1'>
                  <Group justify='space-between' align='flex-start' wrap='nowrap' gap='xs'>
                    <Stack gap={2} miw={0} style={{ flex: 1 }}>
                      <Text fw={600} style={{ overflowWrap: 'anywhere' }}>
                        {item.name}
                      </Text>
                      {meta && (
                        <Text size='xs' c='dimmed'>
                          {meta}
                        </Text>
                      )}
                      {item.wineCount != null && item.wineCount > 0 && (
                        <Text size='xs' c='dimmed'>
                          {t('dict.used', { count: item.wineCount })}
                        </Text>
                      )}
                    </Stack>
                    <Group gap={4} wrap='nowrap' style={{ flexShrink: 0 }}>
                      <ActionIcon
                        variant='light'
                        onClick={() => setModal({ opened: true, item })}
                        aria-label={t('common.edit')}
                      >
                        <Pencil size={16} />
                      </ActionIcon>
                      <ActionIcon
                        variant='light'
                        color='red'
                        onClick={() => confirmDelete(item)}
                        aria-label={t('common.delete')}
                      >
                        <Trash2 size={16} />
                      </ActionIcon>
                    </Group>
                  </Group>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      <DictionaryFormModal
        opened={modal.opened}
        kind={kind}
        item={modal.item}
        onClose={() => setModal({ opened: false, item: null })}
        onSaved={() => {
          void queryClient.invalidateQueries({ queryKey: ['dictionaries'] });
        }}
      />
    </Stack>
  );
}
