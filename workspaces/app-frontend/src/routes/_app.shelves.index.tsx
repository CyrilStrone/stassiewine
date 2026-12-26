import { useQuery } from '@tanstack/react-query';
import { createFileRoute, Link } from '@tanstack/react-router';
import { Alert, Badge, Button, Card, Group, Progress, SimpleGrid, Stack, Text, Title } from '@ui/core';
import { useState } from 'react';
import { PageHeader } from '../components/PageHeader';
import { ShelvesPageSkeleton } from '../components/PageSkeletons';
import { ShelfFormModal } from '../components/ShelfFormModal';
import { StateView } from '../components/StateView';
import { Archive, MapPin, Plus } from '../components/ui/icon';
import { get } from '../lib/api';
import { useI18n } from '../lib/i18n';
import type { ShelfListItem } from '../lib/types';

export const Route = createFileRoute('/_app/shelves/')({
  component: ShelvesPage,
});

function ShelvesPage() {
  const { t } = useI18n();
  const [createOpened, setCreateOpened] = useState(false);

  const shelves = useQuery({
    queryKey: ['shelves'],
    queryFn: () => get<{ items: ShelfListItem[] }>('/api/shelves').then((result) => result.items),
  });

  const items = shelves.data ?? [];

  return (
    <Stack gap='lg'>
      <PageHeader
        title={t('shelves.title')}
        actions={[
          {
            key: 'add',
            label: t('shelves.add'),
            icon: <Plus size={18} />,
            primary: true,
            variant: 'filled',
            onClick: () => setCreateOpened(true),
          },
        ]}
      />

      {shelves.isLoading && <ShelvesPageSkeleton />}
      {shelves.isError && <Alert color='red'>{t('errors.generic')}</Alert>}
      {!shelves.isLoading && !shelves.isError && items.length === 0 && (
        <StateView
          icon={<Archive size={26} />}
          title={t('shelves.noShelves')}
          actions={
            <Button leftSection={<Plus size={16} />} onClick={() => setCreateOpened(true)}>
              {t('shelves.add')}
            </Button>
          }
        />
      )}

      <SimpleGrid cols={{ base: 1, sm: 2, lg: 3 }}>
        {items.map((shelf) => {
          const hasGrid = shelf.rows > 0 && shelf.cols > 0;
          const percent =
            shelf.capacity > 0 ? Math.min(100, Math.round((shelf.activeCount / shelf.capacity) * 100)) : 0;
          return (
            <Card
              key={shelf.id}
              component={Link as any}
              to='/shelves/$shelfId'
              params={{ shelfId: shelf.id }}
              withBorder
              padding='lg'
              radius='md'
              className='block text-inherit no-underline transition hover:border-[var(--accent)]'
              style={{ textDecoration: 'none', color: 'inherit' }}
            >
              <Stack gap='sm'>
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
              </Stack>
            </Card>
          );
        })}
      </SimpleGrid>

      <ShelfFormModal
        opened={createOpened}
        shelf={null}
        onClose={() => setCreateOpened(false)}
        onSaved={() => undefined}
      />
    </Stack>
  );
}
