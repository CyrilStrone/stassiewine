import {
  ActionIcon,
  Alert,
  Badge,
  Button,
  Card,
  Group,
  Loader,
  Paper,
  Progress,
  SimpleGrid,
  Stack,
  Text,
  Title,
} from '@mantine/core';
import { modals } from '@mantine/modals';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createFileRoute, Link } from '@tanstack/react-router';
import { useState } from 'react';
import { PageHeader } from '../components/PageHeader';
import { ShelfFormModal } from '../components/ShelfFormModal';
import { Archive, MapPin, Pencil, Plus, Trash2 } from '../components/ui/icon';
import { ApiError, del, get } from '../lib/api';
import { useI18n } from '../lib/i18n';
import type { ShelfListItem } from '../lib/types';
import { showError, showSuccess } from '../lib/ui';

export const Route = createFileRoute('/_app/shelves/')({
  component: ShelvesPage,
});

function ShelvesPage() {
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const [modal, setModal] = useState<{ opened: boolean; shelf: ShelfListItem | null }>({ opened: false, shelf: null });

  const shelves = useQuery({
    queryKey: ['shelves'],
    queryFn: () => get<{ items: ShelfListItem[] }>('/api/shelves').then((result) => result.items),
  });

  const remove = useMutation({
    mutationFn: (shelfId: string) => del(`/api/shelves/${shelfId}`),
    onSuccess: async () => {
      showSuccess(t('shelves.deleted'));
      await queryClient.invalidateQueries({ queryKey: ['shelves'] });
      await queryClient.invalidateQueries({ queryKey: ['wines'] });
      await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (error) => {
      if (error instanceof ApiError && error.code === 'LAST_SHELF') showError(error, t('shelves.lastShelf'));
      else showError(error, t('errors.generic'));
    },
  });

  const confirmDelete = (shelf: ShelfListItem) => {
    modals.openConfirmModal({
      title: t('shelves.delete'),
      children: <Text size='sm'>{t('shelves.confirmDelete', { name: shelf.name })}</Text>,
      labels: { confirm: t('common.delete'), cancel: t('common.cancel') },
      confirmProps: { color: 'red', variant: 'light' },
      onConfirm: () => remove.mutate(shelf.id),
    });
  };

  const items = shelves.data ?? [];

  return (
    <Stack gap='lg'>
      <PageHeader
        title={t('shelves.title')}
        actions={[
          {
            key: 'add',
            primary: true,
            node: (
              <Button leftSection={<Plus size={16} />} onClick={() => setModal({ opened: true, shelf: null })}>
                {t('shelves.add')}
              </Button>
            ),
          },
        ]}
      />

      {shelves.isLoading && (
        <Paper withBorder p='xl' radius='md'>
          <Group justify='center' gap='sm'>
            <Loader size='sm' />
            <Text c='dimmed'>{t('common.loading')}</Text>
          </Group>
        </Paper>
      )}
      {shelves.isError && <Alert color='red'>{t('errors.generic')}</Alert>}
      {!shelves.isLoading && !shelves.isError && items.length === 0 && (
        <Paper withBorder p='xl' radius='md'>
          <Stack align='center' gap='sm'>
            <Archive size={40} />
            <Text c='dimmed'>{t('shelves.noShelves')}</Text>
            <Button leftSection={<Plus size={16} />} onClick={() => setModal({ opened: true, shelf: null })}>
              {t('shelves.add')}
            </Button>
          </Stack>
        </Paper>
      )}

      <SimpleGrid cols={{ base: 1, sm: 2, lg: 3 }}>
        {items.map((shelf) => {
          const hasGrid = shelf.rows > 0 && shelf.cols > 0;
          const percent =
            shelf.capacity > 0 ? Math.min(100, Math.round((shelf.activeCount / shelf.capacity) * 100)) : 0;
          return (
            <Card key={shelf.id} withBorder padding='lg' radius='md'>
              <Stack gap='sm'>
                <Group justify='space-between' align='flex-start' wrap='nowrap'>
                  <Stack gap={2}>
                    <Title order={4}>{shelf.name}</Title>
                    {shelf.location && (
                      <Group gap={4}>
                        <MapPin size={14} />
                        <Text size='sm' c='dimmed'>
                          {shelf.location}
                        </Text>
                      </Group>
                    )}
                  </Stack>
                  <Group gap={4} wrap='nowrap'>
                    <ActionIcon
                      variant='subtle'
                      onClick={() => setModal({ opened: true, shelf })}
                      aria-label={t('common.edit')}
                    >
                      <Pencil size={16} />
                    </ActionIcon>
                    <ActionIcon
                      variant='light'
                      color='red'
                      onClick={() => confirmDelete(shelf)}
                      aria-label={t('common.delete')}
                    >
                      <Trash2 size={16} />
                    </ActionIcon>
                  </Group>
                </Group>
                {shelf.description && (
                  <Text size='sm' c='dimmed'>
                    {shelf.description}
                  </Text>
                )}
                <Group gap='xs' wrap='wrap'>
                  <Badge variant='light' color={shelf.activeCount > 0 ? 'teal' : 'gray'}>
                    {t('shelves.occupied', { count: shelf.activeCount })}
                  </Badge>
                  {shelf.openedCount > 0 && (
                    <Badge variant='light' color='orange'>
                      {t('wines.opened', { count: shelf.openedCount })}
                    </Badge>
                  )}
                  {hasGrid ? (
                    <Badge variant='outline'>
                      {shelf.rows} × {shelf.cols} · {t('shelves.capacity', { count: shelf.capacity })}
                    </Badge>
                  ) : (
                    <Badge variant='outline'>{t('shelves.noGrid')}</Badge>
                  )}
                </Group>
                {hasGrid && <Progress value={percent} color={percent >= 100 ? 'red' : undefined} />}
                <Button
                  component={Link as any}
                  to='/shelves/$shelfId'
                  params={{ shelfId: shelf.id }}
                  variant='light'
                  fullWidth
                >
                  {t('shelves.open')}
                </Button>
              </Stack>
            </Card>
          );
        })}
      </SimpleGrid>

      <ShelfFormModal
        opened={modal.opened}
        shelf={modal.shelf}
        onClose={() => setModal({ opened: false, shelf: null })}
        onSaved={() => undefined}
      />
    </Stack>
  );
}
