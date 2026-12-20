import {
  Alert,
  Badge,
  Button,
  Card,
  Divider,
  Group,
  Loader,
  Modal,
  Paper,
  SegmentedControl,
  SimpleGrid,
  Stack,
  Table,
  TagsInput,
  Text,
  Textarea,
  Title,
} from '@mantine/core';
import { modals } from '@mantine/modals';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { AdaptiveSelect } from '../components/AdaptiveSelect';
import { ConsumeBottleModal, EditBottleModal, MoveBottleModal, OpenBottleModal } from '../components/BottleDialogs';
import { PageHeader } from '../components/PageHeader';
import { ShelfFormModal } from '../components/ShelfFormModal';
import { ArrowLeft, ChevronRight, Move, Pencil, Plus, Trash2 } from '../components/ui/icon';
import { ApiError, del, get, patch, post } from '../lib/api';
import { bottleStatusLabel, formatDate, sweetnessLabel, wineTypeLabel } from '../lib/format';
import { useI18n } from '../lib/i18n';
import type {
  Bottle,
  DictionaryItem,
  ShelfBottle,
  ShelfDetail,
  ShelfListItem,
  WineDetail,
  WineListItem,
} from '../lib/types';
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
  const [openBottle, setOpenBottle] = useState<ShelfBottle | null>(null);
  const [consumeBottle, setConsumeBottle] = useState<ShelfBottle | null>(null);
  const [editBottle, setEditBottle] = useState<ShelfBottle | null>(null);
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

  const bottleAction = useMutation({
    mutationFn: ({ action, bottleId }: { action: 'cancel-open' | 'delete'; bottleId: string }) => {
      if (action === 'cancel-open') return post(`/api/bottles/${bottleId}/cancel-open`, {});
      return del(`/api/bottles/${bottleId}`, { note: null });
    },
    onSuccess: async () => {
      setSelectedBottle(null);
      await refresh();
    },
    onError: (error) => showError(error, t('errors.generic')),
  });

  if (shelfQuery.isLoading) {
    return (
      <Group justify='center' p='xl'>
        <Loader />
      </Group>
    );
  }
  if (shelfQuery.isError || !shelf) {
    return (
      <Stack>
        <Alert color='red'>{t('errors.generic')}</Alert>
        <Button component={Link as any} to='/shelves' variant='light' w='fit-content'>
          {t('common.back')}
        </Button>
      </Stack>
    );
  }

  const hasGrid = shelf.rows > 0 && shelf.cols > 0;
  const cellBottle = (row: number, col: number) =>
    shelf.bottles.find((bottle) => bottle.rowIndex === row && bottle.colIndex === col) ?? null;
  const unplaced = shelf.bottles.filter((bottle) => bottle.rowIndex == null || bottle.colIndex == null);

  const confirmDelete = () => {
    modals.openConfirmModal({
      title: t('shelves.delete'),
      children: <Text size='sm'>{t('shelves.confirmDelete', { name: shelf.name })}</Text>,
      labels: { confirm: t('common.delete'), cancel: t('common.cancel') },
      confirmProps: { color: 'red' },
      onConfirm: () => removeShelf.mutate(),
    });
  };

  const confirmDeleteBottle = (bottle: ShelfBottle) => {
    modals.openConfirmModal({
      title: t('wineDetail.deleteBottle'),
      children: (
        <Stack gap={4}>
          <Text size='sm' fw={600}>
            {bottle.wineName} · {bottle.year}
          </Text>
          <Text size='sm' c='dimmed'>
            {t('wineDetail.confirmDeleteBottle')}
          </Text>
        </Stack>
      ),
      labels: { confirm: t('common.delete'), cancel: t('common.cancel') },
      confirmProps: { color: 'red' },
      onConfirm: () => bottleAction.mutate({ action: 'delete', bottleId: bottle.id }),
    });
  };

  const renderCell = (row: number, col: number) => {
    const bottle = cellBottle(row, col);
    return (
      <Paper
        component='button'
        type='button'
        onClick={() => (bottle ? setSelectedBottle(bottle) : setAddCell({ row, col }))}
        withBorder
        p='xs'
        radius='sm'
        style={{
          cursor: 'pointer',
          textAlign: 'left',
          width: '100%',
          minHeight: 84,
          backgroundColor: bottle
            ? bottle.status === 'opened'
              ? 'var(--mantine-color-orange-light)'
              : 'var(--mantine-color-default)'
            : 'transparent',
          borderStyle: bottle ? 'solid' : 'dashed',
        }}
      >
        {bottle ? (
          <Stack gap={2}>
            <Text size='xs' fw={600} lineClamp={2}>
              {bottle.wineName}
            </Text>
            <Group gap={4} wrap='wrap'>
              <Badge size='xs' variant='light'>
                {bottle.year}
              </Badge>
              <Badge size='xs' variant='outline' color={bottle.status === 'opened' ? 'orange' : 'teal'}>
                {bottleStatusLabel(bottle.status, locale)}
              </Badge>
            </Group>
          </Stack>
        ) : (
          <Group justify='center' h='100%' mih={60}>
            <Plus size={18} opacity={0.4} />
          </Group>
        )}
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
        <Card withBorder p={{ base: 'xs', sm: 'md' }} radius='md'>
          <Text size='xs' c='dimmed' mb='xs' hiddenFrom='sm'>
            {t('shelves.scrollHint')}
          </Text>
          <Table.ScrollContainer
            minWidth={Math.max(520, (shelf.transpose ? shelf.rows : shelf.cols) * 120 + 120)}
            className='hide-scrollbar'
          >
            <Table withTableBorder withColumnBorders>
              {shelf.transpose ? (
                <>
                  <Table.Thead>
                    <Table.Tr>
                      <Table.Th w={110} />
                      {Array.from({ length: shelf.rows }, (_, row) => (
                        <Table.Th key={row} ta='center'>
                          {shelf.rowLabels[row]?.trim() || t('shelves.rowN', { n: row + 1 })}
                        </Table.Th>
                      ))}
                    </Table.Tr>
                  </Table.Thead>
                  <Table.Tbody>
                    {Array.from({ length: shelf.cols }, (_, col) => (
                      <Table.Tr key={col}>
                        <Table.Th w={110}>{shelf.colLabels[col]?.trim() || t('shelves.colN', { n: col + 1 })}</Table.Th>
                        {Array.from({ length: shelf.rows }, (_, row) => (
                          <Table.Td key={row} p='xs'>
                            {renderCell(row, col)}
                          </Table.Td>
                        ))}
                      </Table.Tr>
                    ))}
                  </Table.Tbody>
                </>
              ) : (
                <>
                  <Table.Thead>
                    <Table.Tr>
                      <Table.Th w={110} />
                      {Array.from({ length: shelf.cols }, (_, col) => (
                        <Table.Th key={col} ta='center'>
                          {shelf.colLabels[col]?.trim() || t('shelves.colN', { n: col + 1 })}
                        </Table.Th>
                      ))}
                    </Table.Tr>
                  </Table.Thead>
                  <Table.Tbody>
                    {Array.from({ length: shelf.rows }, (_, row) => (
                      <Table.Tr key={row}>
                        <Table.Th w={110}>{shelf.rowLabels[row]?.trim() || t('shelves.rowN', { n: row + 1 })}</Table.Th>
                        {Array.from({ length: shelf.cols }, (_, col) => (
                          <Table.Td key={col} p='xs'>
                            {renderCell(row, col)}
                          </Table.Td>
                        ))}
                      </Table.Tr>
                    ))}
                  </Table.Tbody>
                </>
              )}
            </Table>
          </Table.ScrollContainer>
        </Card>
      ) : (
        <Alert variant='light'>{t('shelves.noGrid')}</Alert>
      )}

      <Stack gap='sm'>
        <Stack gap={2}>
          <Title order={4}>{t('shelves.unplaced')}</Title>
          <Text size='xs' c='dimmed'>
            {t('shelves.unplacedHint')}
          </Text>
        </Stack>
        {shelf.bottles.length === 0 ? (
          <Text c='dimmed'>{t('shelves.emptyShelf')}</Text>
        ) : unplaced.length === 0 ? (
          <Text c='dimmed' size='sm'>
            {t('common.none')}
          </Text>
        ) : (
          <Stack gap='xs'>
            {unplaced.map((bottle) => (
              <Card
                key={bottle.id}
                withBorder
                padding='sm'
                radius='sm'
                component='button'
                type='button'
                onClick={() => setSelectedBottle(bottle)}
                style={{ cursor: 'pointer', textAlign: 'left' }}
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
              </Card>
            ))}
          </Stack>
        )}
      </Stack>

      <Modal
        opened={selectedBottle !== null}
        onClose={() => setSelectedBottle(null)}
        title={selectedBottle?.wineName ?? ''}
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
            <Button
              component={Link as any}
              to='/wines/$wineId'
              params={{ wineId: selectedBottle.wineId }}
              variant='subtle'
              size='compact-sm'
              px={0}
              w='fit-content'
              rightSection={<ChevronRight size={14} />}
              onClick={() => setSelectedBottle(null)}
            >
              {t('wineDetail.goToWine')}
            </Button>
            <Divider />
            <Stack gap='sm'>
              {selectedBottle.status === 'closed' ? (
                <Button
                  fullWidth
                  onClick={() => {
                    const target = selectedBottle;
                    setSelectedBottle(null);
                    setOpenBottle(target);
                  }}
                >
                  {t('wineDetail.openBottleFull')}
                </Button>
              ) : (
                <>
                  <Button
                    fullWidth
                    onClick={() => {
                      const target = selectedBottle;
                      setSelectedBottle(null);
                      setConsumeBottle(target);
                    }}
                  >
                    {t('wineDetail.consumeBottle')}
                  </Button>
                  <Button
                    fullWidth
                    variant='light'
                    color='blue'
                    onClick={() => bottleAction.mutate({ action: 'cancel-open', bottleId: selectedBottle.id })}
                  >
                    {t('wineDetail.cancelOpen')}
                  </Button>
                </>
              )}
              {selectedBottle.status === 'closed' && (
                <Button
                  fullWidth
                  variant='default'
                  onClick={() => {
                    const target = selectedBottle;
                    setSelectedBottle(null);
                    setConsumeBottle(target);
                  }}
                >
                  {t('wineDetail.consumeBottle')}
                </Button>
              )}
              <SimpleGrid cols={2} spacing='xs'>
                <Button
                  variant='default'
                  leftSection={<Pencil size={14} />}
                  onClick={() => {
                    const target = selectedBottle;
                    setSelectedBottle(null);
                    setEditBottle(target);
                  }}
                >
                  {t('common.edit')}
                </Button>
                <Button
                  variant='default'
                  leftSection={<Move size={14} />}
                  onClick={() => {
                    const target = selectedBottle;
                    setSelectedBottle(null);
                    setMoveBottle(target);
                  }}
                >
                  {t('wineDetail.moveBottle')}
                </Button>
              </SimpleGrid>
              <Button
                variant='subtle'
                color='red'
                leftSection={<Trash2 size={14} />}
                onClick={() => confirmDeleteBottle(selectedBottle)}
              >
                {t('wineDetail.deleteBottle')}
              </Button>
            </Stack>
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
      <OpenBottleModal
        opened={openBottle !== null}
        bottle={openBottle}
        onClose={() => setOpenBottle(null)}
        onDone={() => void refresh()}
      />
      <ConsumeBottleModal
        opened={consumeBottle !== null}
        bottle={consumeBottle}
        onClose={() => setConsumeBottle(null)}
        onDone={() => void refresh()}
      />
      <EditBottleModal
        opened={editBottle !== null}
        bottle={editBottle}
        onClose={() => setEditBottle(null)}
        onDone={() => void refresh()}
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
  const [mode, setMode] = useState<'existing' | 'new'>('existing');
  const [selectedBottleId, setSelectedBottleId] = useState<string | null>(null);
  const [wineId, setWineId] = useState<string | null>(null);
  const [vintageId, setVintageId] = useState<string | null>(null);
  const [sources, setSources] = useState<string[]>([]);
  const [sourceNote, setSourceNote] = useState('');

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
    setMode('existing');
    setSelectedBottleId(null);
    setWineId(null);
    setVintageId(null);
    setSources([]);
    setSourceNote('');
  }, [opened]);

  useEffect(() => {
    if (!opened || !unplaced.isSuccess) return;
    if (availableBottles.length === 0 && mode !== 'new') setMode('new');
  }, [opened, unplaced.isSuccess, availableBottles.length, mode]);

  const dictionaries = useQuery({
    queryKey: ['dictionaries'],
    queryFn: () => get<{ items: DictionaryItem[] }>('/api/dictionaries').then((result) => result.items),
    enabled: opened && mode === 'new',
    staleTime: 60_000,
  });
  const sourceNames = (dictionaries.data ?? []).filter((item) => item.kind === 'source').map((item) => item.name);
  const sourceOptions = [...new Map(sourceNames.map((name) => [name.toLocaleLowerCase(), name])).values()];
  const wines = useQuery({
    queryKey: ['wines', 'for-cell'],
    queryFn: () => get<{ items: WineListItem[] }>('/api/wines').then((result) => result.items),
    enabled: opened && mode === 'new',
  });
  const wineDetail = useQuery({
    queryKey: ['wine', wineId],
    queryFn: () => get<{ wine: WineDetail }>(`/api/wines/${wineId}`).then((result) => result.wine),
    enabled: opened && mode === 'new' && Boolean(wineId),
  });

  useEffect(() => {
    if (!wineDetail.data) return;
    const vintages = wineDetail.data.vintages;
    if (!vintages.some((vintage) => vintage.id === vintageId)) {
      setVintageId(vintages[0]?.id ?? null);
    }
  }, [wineDetail.data, vintageId]);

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

  const add = useMutation({
    mutationFn: () =>
      post('/api/bottles', {
        vintageId,
        shelfId,
        rowIndex: cell?.row ?? null,
        colIndex: cell?.col ?? null,
        purchasePrice: null,
        drinkUntil: null,
        sources,
        sourceNote: sourceNote.trim() || null,
      }),
    onSuccess: () => {
      showSuccess(t('shelves.bottleAdded'));
      onDone();
      onClose();
    },
    onError: (error) => showError(error, t('errors.generic')),
  });

  const vintages = wineDetail.data?.vintages ?? [];
  const showModeSwitch = unplaced.isSuccess && availableBottles.length > 0;

  return (
    <Modal opened={opened} onClose={onClose} title={t('shelves.addBottleTitle')} size='lg'>
      <Stack>
        {unplaced.isLoading && <Loader size='sm' />}
        {showModeSwitch && (
          <SegmentedControl
            value={mode}
            onChange={(value) => setMode(value as 'existing' | 'new')}
            data={[
              { value: 'existing', label: t('shelves.modeExisting') },
              { value: 'new', label: t('shelves.modeNew') },
            ]}
          />
        )}
        {mode === 'existing' && (
          <>
            {availableBottles.length === 0 ? (
              <Alert color='blue'>{t('shelves.noUnplaced')}</Alert>
            ) : (
              <>
                <Text size='xs' c='dimmed'>
                  {t('shelves.modeExistingHint', { count: availableBottles.length })}
                </Text>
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
              </>
            )}
          </>
        )}
        {mode === 'new' && (
          <>
            <AdaptiveSelect
              label={t('shelves.chooseVintage')}
              searchable
              data={(wines.data ?? []).map((wine) => ({
                value: wine.id,
                label: `${wine.name}${wine.minYear ? ` (${wine.minYear}${wine.maxYear && wine.maxYear !== wine.minYear ? `–${wine.maxYear}` : ''})` : ''}`,
              }))}
              value={wineId}
              onChange={setWineId}
            />
            {wineId && wineDetail.isLoading && <Loader size='sm' />}
            {wineId && wineDetail.data && vintages.length === 0 && (
              <Alert color='orange'>{t('wineDetail.noVintagesToAdd')}</Alert>
            )}
            {vintages.length > 0 && (
              <>
                <AdaptiveSelect
                  label={t('wineDetail.chooseVintage')}
                  data={vintages.map((vintage) => ({
                    value: vintage.id,
                    label: `${vintage.year} · ${t('wines.inStock')}: ${vintage.inStock}`,
                  }))}
                  value={vintageId}
                  onChange={setVintageId}
                  allowDeselect={false}
                />
                <TagsInput
                  label={t('bottleDialog.source')}
                  description={t('wineForm.tagsHint')}
                  data={sourceOptions}
                  value={sources}
                  onChange={setSources}
                />
                <Textarea
                  label={t('bottleDialog.sourceNote')}
                  autosize
                  minRows={2}
                  value={sourceNote}
                  onChange={(event) => setSourceNote(event.currentTarget.value)}
                />
                <Text size='xs' c='dimmed'>
                  {t('wineDetail.addBottleHint')}
                </Text>
              </>
            )}
          </>
        )}
        <Group justify='flex-end'>
          <Button variant='default' onClick={onClose}>
            {t('common.cancel')}
          </Button>
          {mode === 'existing' ? (
            <Button
              loading={placeExisting.isPending}
              disabled={!selectedBottleId}
              onClick={() => placeExisting.mutate()}
            >
              {t('shelves.placeBottle')}
            </Button>
          ) : (
            <Button loading={add.isPending} disabled={!vintageId} onClick={() => add.mutate()}>
              {t('shelves.createAndPlace')}
            </Button>
          )}
        </Group>
      </Stack>
    </Modal>
  );
}
