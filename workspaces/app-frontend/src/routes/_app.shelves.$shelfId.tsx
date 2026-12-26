import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import {
  Alert,
  Badge,
  Button,
  Card,
  Group,
  Loader,
  Modal,
  Paper,
  SimpleGrid,
  Stack,
  Text,
  ThemeIcon,
  Title,
} from '@ui/core';
import { modals } from '@ui/modals';
import { Fragment, useEffect, useState } from 'react';
import { AdaptiveSelect } from '../components/AdaptiveSelect';
import { BackButton } from '../components/BackButton';
import { MoveBottleModal } from '../components/BottleDialogs';
import { PageHeader } from '../components/PageHeader';
import { ShelfFormModal } from '../components/ShelfFormModal';
import { StateView } from '../components/StateView';
import { Archive, ChevronRight, Move, Pencil, Plus, Trash2, Wine } from '../components/ui/icon';
import { ApiError, del, get, patch } from '../lib/api';
import { bottleStatusLabel, formatDate, sweetnessLabel, wineTypeLabel } from '../lib/format';
import { useI18n } from '../lib/i18n';
import type { Bottle, ShelfBottle, ShelfDetail, ShelfListItem } from '../lib/types';
import { showError, showSuccess } from '../lib/ui';

export const Route = createFileRoute('/_app/shelves/$shelfId')({
  component: ShelfDetailPage,
});

function ShelfDetailPage() {
  const { shelfId } = Route.useParams();
  const { t, locale } = useI18n();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const shelfQuery = useQuery({
    queryKey: ['shelf', shelfId],
    queryFn: () => get<{ shelf: ShelfDetail }>(`/api/shelves/${shelfId}`).then((result) => result.shelf),
  });
  const shelvesQuery = useQuery({
    queryKey: ['shelves'],
    queryFn: () => get<{ items: ShelfListItem[] }>('/api/shelves').then((result) => result.items),
  });
  const shelf = shelfQuery.data;
  const shelves = shelvesQuery.data ?? [];

  const [editOpened, setEditOpened] = useState(false);
  const [addCell, setAddCell] = useState<{ row: number; col: number } | null>(null);
  const [selectedBottle, setSelectedBottle] = useState<ShelfBottle | null>(null);
  const [moveBottle, setMoveBottle] = useState<ShelfBottle | null>(null);

  const refresh = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['shelf', shelfId] }),
      queryClient.invalidateQueries({ queryKey: ['shelves'] }),
      queryClient.invalidateQueries({ queryKey: ['wines'] }),
      queryClient.invalidateQueries({ queryKey: ['wine'] }),
      queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
      queryClient.invalidateQueries({ queryKey: ['history'] }),
    ]);
  };

  const removeShelf = useMutation({
    mutationFn: () => del(`/api/shelves/${shelfId}`),
    onSuccess: async () => {
      showSuccess(t('shelves.deleted'));
      await queryClient.invalidateQueries({ queryKey: ['shelves'] });
      await queryClient.invalidateQueries({ queryKey: ['wines'] });
      await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      await navigate({ to: '/shelves' });
    },
    onError: (error) => {
      if (error instanceof ApiError && error.code === 'LAST_SHELF') showError(error, t('shelves.lastShelf'));
      else showError(error, t('errors.generic'));
    },
  });

  if (shelfQuery.isLoading) {
    return <StateView loading icon={<Archive size={26} />} title={t('common.loading')} minHeight={320} />;
  }
  if (shelfQuery.isError || !shelf) {
    return (
      <Stack>
        <Alert color='red'>{t('errors.generic')}</Alert>
        <BackButton to='/shelves' label={t('common.back')} />
      </Stack>
    );
  }

  const hasGrid = shelf.rows > 0 && shelf.cols > 0;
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
  const cellBottle = (row: number, col: number) =>
    shelf.bottles.find((bottle) => bottle.rowIndex === row && bottle.colIndex === col) ?? null;
  const unplaced = shelf.bottles.filter((bottle) => bottle.rowIndex == null || bottle.colIndex == null);

  const confirmDelete = () => {
    modals.openConfirmModal({
      title: t('shelves.delete'),
      children: <Text size='sm'>{t('shelves.confirmDelete', { name: shelf.name })}</Text>,
      labels: { confirm: t('common.delete'), cancel: t('common.cancel') },
      confirmProps: { color: 'red', variant: 'light' },
      onConfirm: () => removeShelf.mutate(),
    });
  };

  const renderCell = (row: number, col: number) => {
    const bottle = cellBottle(row, col);
    if (bottle) {
      return (
        <Paper
          key={`${row}:${col}`}
          component='button'
          type='button'
          className='shelf-grid-cell'
          data-occupied
          data-opened={bottle.status === 'opened' || undefined}
          onClick={() => setSelectedBottle(bottle)}
        >
          <Text size='sm' fw={600} lh={1.25} lineClamp={2} style={{ overflowWrap: 'anywhere' }}>
            {bottle.wineName}
          </Text>
          <Group gap={6} wrap='wrap' mt='auto'>
            <Badge size='xs' variant='light' color='gray' tt='none'>
              {bottle.year}
            </Badge>
            <Badge size='xs' variant='light' color={bottle.status === 'opened' ? 'orange' : 'teal'} tt='none'>
              {bottleStatusLabel(bottle.status, locale)}
            </Badge>
          </Group>
        </Paper>
      );
    }
    return (
      <Paper
        key={`${row}:${col}`}
        component='button'
        type='button'
        className='shelf-grid-cell'
        data-empty
        aria-label={t('shelves.addHere')}
        onClick={() => setAddCell({ row, col })}
      >
        <Plus size={20} opacity={0.4} />
      </Paper>
    );
  };

  return (
    <Stack gap='lg'>
      <PageHeader
        title={shelf.name}
        description={
          shelf.location || shelf.description ? (
            <Stack gap={2}>
              {shelf.location && <span>{shelf.location}</span>}
              {shelf.description && <span>{shelf.description}</span>}
            </Stack>
          ) : undefined
        }
        back={{ to: '/shelves', label: t('common.back') }}
        actions={[
          {
            key: 'edit',
            primary: true,
            node: (
              <Button variant='light' leftSection={<Pencil size={16} />} onClick={() => setEditOpened(true)}>
                {t('shelves.edit')}
              </Button>
            ),
          },
          {
            key: 'delete',
            node: (
              <Button
                color='red'
                variant='light'
                leftSection={<Trash2 size={16} />}
                onClick={confirmDelete}
                loading={removeShelf.isPending}
              >
                {t('shelves.delete')}
              </Button>
            ),
          },
        ]}
      />
      <Group gap='xs' wrap='wrap' mt={-8}>
        {hasGrid ? (
          <Badge variant='outline' tt='none'>
            {shelf.rows} × {shelf.cols} · {t('shelves.capacity', { count: shelf.rows * shelf.cols })}
          </Badge>
        ) : (
          <Badge variant='outline' tt='none'>
            {t('shelves.noGrid')}
          </Badge>
        )}
        <Badge variant='light' color='teal' tt='none'>
          {t('shelves.occupied', { count: shelf.bottles.length })}
        </Badge>
      </Group>

      {hasGrid ? (
        <Card withBorder p={{ base: 'sm', sm: 'lg' }} radius='md'>
          <Text size='xs' c='dimmed' mb='xs' hiddenFrom='sm'>
            {t('shelves.scrollHint')}
          </Text>
          <div style={{ overflowX: 'auto', paddingBottom: 4 }}>
            <div
              className='shelf-grid'
              style={{
                gridTemplateColumns: `minmax(96px, auto) repeat(${displayCols}, minmax(112px, 1fr))`,
                minWidth: displayCols * 120 + 104,
              }}
            >
              <div />
              {Array.from({ length: displayCols }, (_, col) => (
                <div key={`col-${col}`} className='shelf-grid-label shelf-grid-col-label' title={colTitle(col)}>
                  {colTitle(col)}
                </div>
              ))}
              {Array.from({ length: displayRows }, (_, displayRow) => (
                <Fragment key={displayRow}>
                  <div className='shelf-grid-label' title={rowTitle(displayRow)}>
                    {rowTitle(displayRow)}
                  </div>
                  {Array.from({ length: displayCols }, (_, displayCol) => {
                    const row = shelf.transpose ? displayCol : displayRow;
                    const col = shelf.transpose ? displayRow : displayCol;
                    return renderCell(row, col);
                  })}
                </Fragment>
              ))}
            </div>
          </div>
        </Card>
      ) : (
        <Alert variant='light'>{t('shelves.noGrid')}</Alert>
      )}

      {!hasGrid && shelf.bottles.length === 0 && <Text c='dimmed'>{t('shelves.emptyShelf')}</Text>}

      {unplaced.length > 0 && (
        <Stack gap='sm'>
          <Stack gap={2}>
            <Title order={4}>{t('shelves.unplaced')}</Title>
            <Text size='xs' c='dimmed'>
              {t('shelves.unplacedHint')}
            </Text>
          </Stack>
          <Stack gap='xs'>
            {unplaced.map((bottle) => (
              <Paper
                key={bottle.id}
                withBorder
                p='sm'
                radius='md'
                component='button'
                type='button'
                className='shelf-unplaced-item'
                onClick={() => setSelectedBottle(bottle)}
              >
                <Group justify='space-between' wrap='wrap'>
                  <Stack gap={2}>
                    <Text fw={600}>
                      {bottle.wineName} · {bottle.year}
                    </Text>
                    <Text size='xs' c='dimmed'>
                      {wineTypeLabel(bottle.wineType, locale)} · {sweetnessLabel(bottle.wineSweetness, locale)}
                    </Text>
                  </Stack>
                  <Badge color={bottle.status === 'opened' ? 'orange' : 'teal'} variant='light'>
                    {bottleStatusLabel(bottle.status, locale)}
                  </Badge>
                </Group>
              </Paper>
            ))}
          </Stack>
        </Stack>
      )}

      <Modal
        opened={selectedBottle !== null}
        onClose={() => setSelectedBottle(null)}
        title={selectedBottle?.wineName ?? ''}
        size='sm'
      >
        {selectedBottle && (
          <Stack>
            <Group gap='xs' wrap='wrap'>
              <Badge variant='light'>{selectedBottle.year}</Badge>
              <Badge color={selectedBottle.status === 'opened' ? 'orange' : 'teal'} variant='light'>
                {bottleStatusLabel(selectedBottle.status, locale)}
              </Badge>
              <Badge variant='outline'>
                {wineTypeLabel(selectedBottle.wineType, locale)} ·{' '}
                {sweetnessLabel(selectedBottle.wineSweetness, locale)}
              </Badge>
            </Group>
            {selectedBottle.status === 'opened' && selectedBottle.openedDrinkBy && (
              <Alert color='orange' variant='light'>
                {t('wineDetail.openedUntil', { date: formatDate(selectedBottle.openedDrinkBy, locale) })}
                {selectedBottle.openReason ? ` — ${selectedBottle.openReason}` : ''}
              </Alert>
            )}
            {selectedBottle.sources.length > 0 && (
              <Stack gap={4}>
                <Text c='dimmed' size='xs' fw={600}>
                  {t('bottleDialog.source')}
                </Text>
                <Group gap={6} wrap='wrap'>
                  {selectedBottle.sources.map((source) => (
                    <Badge key={source} variant='outline' color='grape' tt='none'>
                      {source}
                    </Badge>
                  ))}
                </Group>
              </Stack>
            )}
            {selectedBottle.sourceNote && (
              <Text size='xs' c='dimmed' style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                {selectedBottle.sourceNote}
              </Text>
            )}
            <SimpleGrid cols={2} spacing='xs'>
              <Button
                fullWidth
                variant='light'
                leftSection={<Move size={14} />}
                onClick={() => {
                  const target = selectedBottle;
                  setSelectedBottle(null);
                  setMoveBottle(target);
                }}
              >
                {t('wineDetail.moveBottle')}
              </Button>
              <Button
                component={Link as any}
                to='/wines/$wineId'
                params={{ wineId: selectedBottle.wineId }}
                fullWidth
                variant='default'
                rightSection={<ChevronRight size={14} />}
                onClick={() => setSelectedBottle(null)}
              >
                {t('wineDetail.goToWine')}
              </Button>
            </SimpleGrid>
          </Stack>
        )}
      </Modal>

      <AddBottleToCellModal
        opened={addCell !== null}
        shelfId={shelf.id}
        cell={addCell}
        onClose={() => setAddCell(null)}
        onDone={() => void refresh()}
      />

      <ShelfFormModal
        opened={editOpened}
        shelf={shelf}
        onClose={() => setEditOpened(false)}
        onSaved={() => void refresh()}
      />
      <MoveBottleModal
        opened={moveBottle !== null}
        bottle={moveBottle}
        shelves={shelves}
        onClose={() => setMoveBottle(null)}
        onDone={() => void refresh()}
      />
    </Stack>
  );
}

interface AddBottleToCellModalProps {
  opened: boolean;
  shelfId: string;
  cell: { row: number; col: number } | null;
  onClose: () => void;
  onDone: () => void;
}

function AddBottleToCellModal({ opened, shelfId, cell, onClose, onDone }: AddBottleToCellModalProps) {
  const { t } = useI18n();
  const [selectedBottleId, setSelectedBottleId] = useState<string | null>(null);

  const unplaced = useQuery({
    queryKey: ['bottles', 'unplaced', shelfId],
    queryFn: () =>
      get<{ items: Bottle[] }>(`/api/bottles/unplaced?shelfId=${encodeURIComponent(shelfId)}`).then(
        (result) => result.items,
      ),
    enabled: opened,
  });
  const availableBottles = unplaced.data ?? [];

  useEffect(() => {
    if (!opened) return;
    setSelectedBottleId(null);
  }, [opened]);

  const placeExisting = useMutation({
    mutationFn: () =>
      patch(`/api/bottles/${selectedBottleId}/location`, {
        shelfId,
        rowIndex: cell?.row ?? null,
        colIndex: cell?.col ?? null,
      }),
    onSuccess: () => {
      showSuccess(t('shelves.bottlePlaced'));
      onDone();
      onClose();
    },
    onError: (error) => showError(error, t('errors.generic')),
  });

  return (
    <Modal opened={opened} onClose={onClose} title={t('shelves.addBottleTitle')} size='sm'>
      <Stack>
        {unplaced.isLoading && (
          <Group justify='center' py='md'>
            <Loader size='sm' />
          </Group>
        )}
        {unplaced.isError && <Alert color='red'>{t('errors.generic')}</Alert>}
        {unplaced.isSuccess && availableBottles.length === 0 && (
          <div className='flex flex-col items-center gap-3 py-4 text-center'>
            <ThemeIcon variant='light' size='xl' radius='xl'>
              <Wine size={22} />
            </ThemeIcon>
            <Text size='sm' c='dimmed'>
              {t('shelves.noUnplaced')}
            </Text>
          </div>
        )}
        {availableBottles.length > 0 && (
          <AdaptiveSelect
            label={t('shelves.pickBottle')}
            searchable
            data={availableBottles.map((bottle) => ({
              value: bottle.id,
              label: `${bottle.wineName ?? ''} · ${bottle.year ?? ''}${bottle.shelfName ? ` · ${bottle.shelfName}` : ''}`,
            }))}
            value={selectedBottleId}
            onChange={setSelectedBottleId}
          />
        )}
        <Group justify='flex-end'>
          <Button variant='default' onClick={onClose}>
            {t('common.cancel')}
          </Button>
          {availableBottles.length > 0 && (
            <Button
              loading={placeExisting.isPending}
              disabled={!selectedBottleId}
              onClick={() => placeExisting.mutate()}
            >
              {t('shelves.placeBottle')}
            </Button>
          )}
        </Group>
      </Stack>
    </Modal>
  );
}
