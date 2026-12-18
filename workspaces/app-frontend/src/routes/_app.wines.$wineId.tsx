import {
  ActionIcon,
  Alert,
  AspectRatio,
  Badge,
  Button,
  Card,
  Divider,
  FileButton,
  Grid,
  Group,
  Image,
  Loader,
  Modal,
  Paper,
  Select,
  SimpleGrid,
  Stack,
  Text,
  Textarea,
  ThemeIcon,
  Title,
} from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
import { modals } from '@mantine/modals';
import { type Currency, PHOTO_KIND_LABELS, PHOTO_KINDS, type PhotoKind } from '@stassiewine/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { ActionBar } from '../components/ActionBar';
import { AddBottleModal, EditBottleModal, MoveBottleModal, OpenBottleModal } from '../components/BottleDialogs';
import { InfoTile } from '../components/InfoTile';
import { PageHeader } from '../components/PageHeader';
import { Bot, ImagePlus, Pencil, Plus, Sparkles, Trash2, Wine } from '../components/ui/icon';
import { VintageModal } from '../components/VintageModal';
import { WineForm, type WineFormExtras } from '../components/WineForm';
import { ApiError, api, del, get, patch, post, put } from '../lib/api';
import { countryName } from '../lib/countries';
import {
  bottleStatusLabel,
  formatDate,
  formatDateTime,
  formatMoney,
  formatNumber,
  sweetnessLabel,
  wineTypeLabel,
} from '../lib/format';
import { useI18n } from '../lib/i18n';
import { useMe } from '../lib/queries';
import type { Bottle, ShelfListItem, Vintage, WineDetail } from '../lib/types';
import { showError, showSuccess } from '../lib/ui';

export const Route = createFileRoute('/_app/wines/$wineId')({
  component: WineDetailPage,
});

function WineDetailPage() {
  const { wineId } = Route.useParams();
  const { t, locale } = useI18n();
  const user = useMe().data!;
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const wineQuery = useQuery({
    queryKey: ['wine', wineId],
    queryFn: () => get<{ wine: WineDetail }>(`/api/wines/${wineId}`).then((result) => result.wine),
  });
  const shelvesQuery = useQuery({
    queryKey: ['shelves'],
    queryFn: () => get<{ items: ShelfListItem[] }>('/api/shelves').then((result) => result.items),
  });
  const wine = wineQuery.data;
  const shelves = shelvesQuery.data ?? [];

  const [editOpened, setEditOpened] = useState(false);
  const isMobile = useMediaQuery('(max-width: 48em)');
  const [vintageModal, setVintageModal] = useState<{ opened: boolean; vintage: Vintage | null }>({
    opened: false,
    vintage: null,
  });
  const [addBottle, setAddBottle] = useState<{ opened: boolean; vintageId: string | null }>({
    opened: false,
    vintageId: null,
  });
  const [openBottle, setOpenBottle] = useState<Bottle | null>(null);
  const [editBottle, setEditBottle] = useState<Bottle | null>(null);
  const [moveBottle, setMoveBottle] = useState<Bottle | null>(null);
  const [photoKind, setPhotoKind] = useState<PhotoKind>('face');
  const [uploading, setUploading] = useState(false);

  const refresh = async (updated?: WineDetail) => {
    if (updated) queryClient.setQueryData(['wine', wineId], updated);
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['wine', wineId] }),
      queryClient.invalidateQueries({ queryKey: ['wines'] }),
      queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
      queryClient.invalidateQueries({ queryKey: ['shelves'] }),
      queryClient.invalidateQueries({ queryKey: ['shelf'] }),
      queryClient.invalidateQueries({ queryKey: ['history'] }),
    ]);
  };

  const updateWine = useMutation({
    mutationFn: async ({ input, extras }: { input: Parameters<typeof put>[1]; extras: WineFormExtras }) => {
      await put<{ wine: WineDetail }>(`/api/wines/${wineId}`, input);
      for (const file of extras.photos) {
        const formData = new FormData();
        formData.append('file', file);
        await api(`/api/wines/${wineId}/photos?kind=${extras.photoKind}`, { method: 'POST', body: formData });
      }
      return (await get<{ wine: WineDetail }>(`/api/wines/${wineId}`)).wine;
    },
    onSuccess: async (updated) => {
      showSuccess(t('wineForm.updated'));
      setEditOpened(false);
      await refresh(updated);
    },
    onError: (error) => showError(error, t('errors.generic')),
  });

  const deleteWine = useMutation({
    mutationFn: () => del(`/api/wines/${wineId}`),
    onSuccess: async () => {
      showSuccess(t('wineDetail.wineDeleted'));
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['wines'] }),
        queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
        queryClient.invalidateQueries({ queryKey: ['shelves'] }),
        queryClient.invalidateQueries({ queryKey: ['history'] }),
      ]);
      await navigate({ to: '/wines' });
    },
    onError: (error) => showError(error, t('errors.generic')),
  });

  const deleteVintage = useMutation({
    mutationFn: (vintageId: string) => del<{ wine: WineDetail }>(`/api/vintages/${vintageId}`),
    onSuccess: async (result) => {
      showSuccess(t('wineDetail.vintageDeleted'));
      await refresh(result.wine);
    },
    onError: (error) => showError(error, t('errors.generic')),
  });

  const bottleAction = useMutation({
    mutationFn: ({ action, bottleId }: { action: 'consume' | 'cancel-open' | 'delete'; bottleId: string }) => {
      if (action === 'consume') return post(`/api/bottles/${bottleId}/consume`, { note: null });
      if (action === 'cancel-open') return post(`/api/bottles/${bottleId}/cancel-open`, {});
      return del(`/api/bottles/${bottleId}`, { note: null });
    },
    onSuccess: async () => {
      await refresh();
    },
    onError: (error) => showError(error, t('errors.generic')),
  });

  const deletePhoto = useMutation({
    mutationFn: (photoId: string) => del(`/api/photos/${photoId}`),
    onSuccess: async () => {
      await refresh();
    },
    onError: (error) => showError(error, t('errors.generic')),
  });

  const uploadPhotos = async (files: File[], target: { wine?: boolean; vintageId?: string }) => {
    if (files.length === 0) return;
    setUploading(true);
    try {
      for (const file of files) {
        const formData = new FormData();
        formData.append('file', file);
        const url = target.wine
          ? `/api/wines/${wineId}/photos?kind=${photoKind}`
          : `/api/vintages/${target.vintageId}/photos`;
        await api(url, { method: 'POST', body: formData });
      }
      await refresh();
    } catch (error) {
      showError(error, t('errors.generic'));
    } finally {
      setUploading(false);
    }
  };

  if (wineQuery.isLoading) {
    return (
      <Group justify='center' p='xl'>
        <Loader />
      </Group>
    );
  }
  if (wineQuery.isError || !wine) {
    return (
      <Stack>
        <Alert color='red'>{t('wines.notFound')}</Alert>
        <Button component={Link as any} to='/wines' variant='light' w='fit-content'>
          {t('common.back')}
        </Button>
      </Stack>
    );
  }

  const confirmDeleteWine = () => {
    modals.openConfirmModal({
      title: t('wineDetail.deleteWine'),
      children: <Text size='sm'>{t('wineDetail.confirmDeleteWine')}</Text>,
      labels: { confirm: t('common.delete'), cancel: t('common.cancel') },
      confirmProps: { color: 'red' },
      onConfirm: () => deleteWine.mutate(),
    });
  };

  const confirmDeleteVintage = (vintage: Vintage) => {
    modals.openConfirmModal({
      title: t('wineDetail.deleteVintage'),
      children: <Text size='sm'>{t('wineDetail.confirmDeleteVintage')}</Text>,
      labels: { confirm: t('common.delete'), cancel: t('common.cancel') },
      confirmProps: { color: 'red' },
      onConfirm: () => deleteVintage.mutate(vintage.id),
    });
  };

  const bottleLabel = (bottle: Bottle) => {
    const year = bottle.year ?? wine.vintages.find((vintage) => vintage.id === bottle.vintageId)?.year;
    return year ? `${wine.name} · ${year}` : wine.name;
  };

  const confirmConsume = (bottle: Bottle) => {
    modals.openConfirmModal({
      title: t('wineDetail.consumeBottle'),
      children: (
        <Stack gap={4}>
          <Text size='sm' fw={600}>
            {bottleLabel(bottle)}
          </Text>
          <Text size='sm' c='dimmed'>
            {t('wineDetail.confirmConsumeBottle')}
          </Text>
        </Stack>
      ),
      labels: { confirm: t('common.confirm'), cancel: t('common.cancel') },
      onConfirm: () => bottleAction.mutate({ action: 'consume', bottleId: bottle.id }),
    });
  };

  const confirmDeleteBottle = (bottle: Bottle) => {
    modals.openConfirmModal({
      title: t('wineDetail.deleteBottle'),
      children: (
        <Stack gap={4}>
          <Text size='sm' fw={600}>
            {bottleLabel(bottle)}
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

  const winePhotoKinds = PHOTO_KINDS.filter((kind) => kind !== 'vintage');

  return (
    <Stack gap='lg'>
      <PageHeader
        title={wine.name}
        back={{ to: '/wines', label: t('common.back') }}
        actions={[
          ...(editOpened
            ? []
            : [
                {
                  key: 'edit',
                  primary: true,
                  node: (
                    <Button variant='light' leftSection={<Pencil size={16} />} onClick={() => setEditOpened(true)}>
                      {t('common.edit')}
                    </Button>
                  ),
                },
              ]),
          {
            key: 'ai',
            node: (
              <Button
                component={Link as any}
                to='/import'
                search={{ wineId: wine.id }}
                variant='light'
                leftSection={<Sparkles size={16} />}
              >
                {t('wineDetail.aiFill')}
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
                onClick={confirmDeleteWine}
                loading={deleteWine.isPending}
              >
                {t('wineDetail.deleteWine')}
              </Button>
            ),
          },
        ]}
      />

      <Group gap={6} wrap='wrap'>
        <Badge variant='light' tt='none'>
          {wineTypeLabel(wine.type, locale)}
        </Badge>
        <Badge variant='outline' tt='none'>
          {sweetnessLabel(wine.sweetness, locale)}
        </Badge>
        {wine.volumeMl && (
          <Badge variant='outline' tt='none'>
            {wine.volumeMl} ml
          </Badge>
        )}
        {wine.countryCode && (
          <Badge variant='outline' tt='none'>
            {countryName(wine.countryCode, locale)}
          </Badge>
        )}
        {wine.regionName && (
          <Badge variant='outline' tt='none'>
            {wine.regionName}
          </Badge>
        )}
        {wine.appellationName && (
          <Badge variant='outline' tt='none'>
            {wine.appellationName}
          </Badge>
        )}
      </Group>

      <Grid gap='md' align='stretch'>
        <Grid.Col span={{ base: 12, md: 7 }}>
          <Card withBorder p={{ base: 'md', sm: 'lg' }} radius='md' h='100%'>
            <Stack gap='sm'>
              <Title order={4}>{t('common.more')}</Title>
              {wine.grapes.length > 0 && (
                <Stack gap={4}>
                  <Text size='xs' c='dimmed' fw={600}>
                    {t('wineForm.grapes')}
                  </Text>
                  <Group gap={6} wrap='wrap'>
                    {wine.grapes.map((grape) => (
                      <Badge key={grape} variant='light' tt='none'>
                        {grape}
                      </Badge>
                    ))}
                  </Group>
                </Stack>
              )}
              {wine.foods.length > 0 && (
                <Stack gap={4}>
                  <Text size='xs' c='dimmed' fw={600}>
                    {t('wineForm.foods')}
                  </Text>
                  <Group gap={6} wrap='wrap'>
                    {wine.foods.map((food) => (
                      <Badge key={food} variant='light' color='teal' tt='none'>
                        {food}
                      </Badge>
                    ))}
                  </Group>
                </Stack>
              )}
              {wine.attributes.length > 0 && (
                <Stack gap={4}>
                  <Text size='xs' c='dimmed' fw={600}>
                    {t('wineForm.attributes')}
                  </Text>
                  <Group gap={6} wrap='wrap'>
                    {wine.attributes.map((attribute) => (
                      <Badge key={attribute} variant='outline' tt='none'>
                        {attribute}
                      </Badge>
                    ))}
                  </Group>
                </Stack>
              )}
              {wine.vineyards.length > 0 && (
                <Stack gap={4}>
                  <Text size='xs' c='dimmed' fw={600}>
                    {t('wineForm.vineyards')}
                  </Text>
                  <Group gap={6} wrap='wrap'>
                    {wine.vineyards.map((vineyard) => (
                      <Badge key={vineyard} variant='outline' color='green' tt='none'>
                        {vineyard}
                      </Badge>
                    ))}
                  </Group>
                </Stack>
              )}
              {wine.note && (
                <Stack gap={2}>
                  <Text size='xs' c='dimmed' fw={600}>
                    {t('wineForm.note')}
                  </Text>
                  <Text size='sm'>{wine.note}</Text>
                </Stack>
              )}
              <Divider mt='xs' />
              <SimpleGrid cols={3} spacing='sm'>
                <InfoTile label={t('wineDetail.totalBottles')} value={wine.inStock} />
                <InfoTile
                  label={t('wines.rating')}
                  value={wine.avgRating != null ? formatNumber(wine.avgRating, locale) : '—'}
                />
                <InfoTile
                  label={t('wines.avgPrice')}
                  value={wine.avgPrice != null ? formatMoney(wine.avgPrice, user.currency, locale) : '—'}
                />
              </SimpleGrid>
            </Stack>
          </Card>
        </Grid.Col>

        <Grid.Col span={{ base: 12, md: 5 }}>
          <Card withBorder p={{ base: 'md', sm: 'lg' }} radius='md' h='100%'>
            <Stack gap='sm'>
              <Group justify='space-between' align='center'>
                <Title order={4}>{t('wineDetail.addPhotos')}</Title>
                {wine.photos.length > 0 && (
                  <Badge variant='light' tt='none'>
                    {wine.photos.length}
                  </Badge>
                )}
              </Group>
              <SimpleGrid cols={{ base: 1, xs: 2 }} spacing='xs'>
                <Select
                  label={t('wineDetail.photoKind')}
                  data={winePhotoKinds.map((kind) => ({ value: kind, label: PHOTO_KIND_LABELS[kind] }))}
                  value={photoKind}
                  onChange={(value) => value && setPhotoKind(value as PhotoKind)}
                  allowDeselect={false}
                />
                <FileButton multiple accept='image/*' onChange={(files) => void uploadPhotos(files, { wine: true })}>
                  {(props) => (
                    <Button
                      {...props}
                      variant='light'
                      leftSection={<ImagePlus size={16} />}
                      loading={uploading}
                      style={{ alignSelf: 'flex-end' }}
                      fullWidth
                    >
                      {uploading ? t('wineDetail.uploading') : t('wineDetail.addPhotos')}
                    </Button>
                  )}
                </FileButton>
              </SimpleGrid>
              {wine.photos.length > 0 ? (
                <SimpleGrid cols={{ base: 3, sm: 4 }} spacing='xs'>
                  {wine.photos.map((photo) => (
                    <Card key={photo.id} withBorder padding={4} radius='sm'>
                      <AspectRatio ratio={1}>
                        <Image src={photo.thumbUrl} alt={photo.kind} className='wine-photo' />
                      </AspectRatio>
                      <Group justify='space-between' mt={4} gap={2} wrap='nowrap'>
                        <Text size='xs' c='dimmed' lineClamp={1}>
                          {PHOTO_KIND_LABELS[photo.kind]}
                        </Text>
                        <ActionIcon
                          size='xs'
                          color='red'
                          variant='subtle'
                          onClick={() => deletePhoto.mutate(photo.id)}
                          aria-label={t('common.delete')}
                        >
                          <Trash2 size={12} />
                        </ActionIcon>
                      </Group>
                    </Card>
                  ))}
                </SimpleGrid>
              ) : (
                <Paper
                  withBorder
                  p='lg'
                  radius='sm'
                  style={{
                    borderStyle: 'dashed',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flex: 1,
                    minHeight: 120,
                  }}
                >
                  <Stack align='center' gap='xs'>
                    <ThemeIcon variant='light' size='xl' radius='xl'>
                      <ImagePlus size={22} />
                    </ThemeIcon>
                    <Text size='xs' c='dimmed' ta='center' maw={260}>
                      {t('wineForm.photosHint')}
                    </Text>
                  </Stack>
                </Paper>
              )}
            </Stack>
          </Card>
        </Grid.Col>
      </Grid>

      <Card withBorder p={{ base: 'md', sm: 'lg' }} radius='md'>
        <Stack gap='sm'>
          <Group justify='space-between' align='flex-start' wrap='wrap' gap='sm'>
            <Group gap='xs' align='center'>
              <Bot size={18} />
              <Title order={4}>{t('wineDetail.foodSuggestions')}</Title>
            </Group>
            <AiPairingsButton wineId={wine.id} onDone={() => void refresh()} />
          </Group>
          {wine.foodSuggestions.length === 0 ? (
            <Text size='sm' c='dimmed'>
              {t('wineDetail.generatePairings')}
            </Text>
          ) : (
            <Stack gap='xs'>
              {wine.foodSuggestions.map((suggestion) => (
                <Paper key={suggestion.id} withBorder p='xs' radius='sm'>
                  <Group justify='space-between' align='center' wrap='wrap' gap='xs'>
                    <Text size='sm' fw={600} style={{ flex: '1 1 140px' }}>
                      {suggestion.name}
                    </Text>
                    <SimpleGrid cols={2} spacing={6} style={{ flex: '1 1 200px', maxWidth: 260 }}>
                      <Button
                        size='compact-xs'
                        variant='light'
                        color='teal'
                        onClick={() => acceptSuggestion(suggestion.id, refresh, t, showError)}
                      >
                        {t('wineDetail.acceptPairing')}
                      </Button>
                      <Button
                        size='compact-xs'
                        variant='subtle'
                        color='red'
                        onClick={() => removeSuggestion(suggestion.id, refresh, showError, t)}
                      >
                        {t('wineDetail.removePairing')}
                      </Button>
                    </SimpleGrid>
                  </Group>
                </Paper>
              ))}
            </Stack>
          )}
        </Stack>
      </Card>

      <Group justify='space-between' align='center' wrap='wrap' gap='sm'>
        <Title order={3}>{t('wines.vintages')}</Title>
        <ActionBar
          items={[
            {
              key: 'add-vintage',
              node: (
                <Button
                  leftSection={<Plus size={16} />}
                  onClick={() => setVintageModal({ opened: true, vintage: null })}
                >
                  {t('wineDetail.addVintage')}
                </Button>
              ),
            },
            {
              key: 'add-bottle',
              node: (
                <Button
                  variant='light'
                  leftSection={<Plus size={16} />}
                  onClick={() => setAddBottle({ opened: true, vintageId: null })}
                >
                  {t('wineDetail.addBottle')}
                </Button>
              ),
            },
          ]}
        />
      </Group>

      {wine.vintages.length === 0 ? (
        <Alert variant='light'>{t('wineDetail.noVintages')}</Alert>
      ) : (
        wine.vintages.map((vintage) => (
          <VintageCard
            key={vintage.id}
            vintage={vintage}
            wineId={wine.id}
            currency={user.currency}
            onEdit={() => setVintageModal({ opened: true, vintage })}
            onDelete={() => confirmDeleteVintage(vintage)}
            onAddBottle={() => setAddBottle({ opened: true, vintageId: vintage.id })}
            onOpenBottle={setOpenBottle}
            onMoveBottle={setMoveBottle}
            onConsume={confirmConsume}
            onCancelOpen={(bottle) => bottleAction.mutate({ action: 'cancel-open', bottleId: bottle.id })}
            onEditBottle={setEditBottle}
            onDeleteBottle={confirmDeleteBottle}
            onUploadPhotos={(files) => void uploadPhotos(files, { vintageId: vintage.id })}
            onDeletePhoto={(photoId) => deletePhoto.mutate(photoId)}
            onRefresh={() => void refresh()}
          />
        ))
      )}

      <Modal
        opened={editOpened}
        onClose={() => setEditOpened(false)}
        title={t('wineForm.editTitle')}
        size='xl'
        fullScreen={Boolean(isMobile)}
        closeOnClickOutside={false}
      >
        <WineForm
          mode='edit'
          initial={{
            name: wine.name,
            type: wine.type,
            sweetness: wine.sweetness,
            volumeMl: wine.volumeMl,
            countryCode: wine.countryCode,
            region: wine.regionName,
            appellation: wine.appellationName,
            grapes: wine.grapes,
            foods: wine.foods,
            attributes: wine.attributes,
            sources: wine.sources,
            vineyards: wine.vineyards,
            sourceNote: wine.sourceNote,
            note: wine.note,
          }}
          existingPhotos={wine.photos}
          onDeleteExistingPhoto={(photoId) => deletePhoto.mutate(photoId)}
          submitting={updateWine.isPending}
          onSubmit={async (input, _vintage, extras) => {
            await updateWine.mutateAsync({ input, extras });
          }}
          onCancel={() => setEditOpened(false)}
        />
      </Modal>

      <VintageModal
        opened={vintageModal.opened}
        wineId={wine.id}
        vintage={vintageModal.vintage}
        onClose={() => setVintageModal({ opened: false, vintage: null })}
        onSaved={(updated) => void refresh(updated)}
      />
      <AddBottleModal
        opened={addBottle.opened}
        wine={wine}
        shelves={shelves}
        initialVintageId={addBottle.vintageId}
        onClose={() => setAddBottle({ opened: false, vintageId: null })}
        onDone={() => void refresh()}
      />
      <OpenBottleModal
        opened={openBottle !== null}
        bottle={openBottle}
        onClose={() => setOpenBottle(null)}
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

async function acceptSuggestion(
  suggestionId: string,
  refresh: () => void | Promise<void>,
  t: ReturnType<typeof useI18n>['t'],
  showErrorFn: typeof showError,
) {
  try {
    await post(`/api/food-suggestions/${suggestionId}/accept`, {});
    showSuccess(t('common.saved'));
    await refresh();
  } catch (error) {
    showErrorFn(error, t('errors.generic'));
  }
}

async function removeSuggestion(
  suggestionId: string,
  refresh: () => void | Promise<void>,
  showErrorFn: typeof showError,
  t: ReturnType<typeof useI18n>['t'],
) {
  try {
    await del(`/api/food-suggestions/${suggestionId}`);
    await refresh();
  } catch (error) {
    showErrorFn(error, t('errors.generic'));
  }
}

function AiPairingsButton({ wineId, onDone }: { wineId: string; onDone: () => void }) {
  const { t } = useI18n();
  const generate = useMutation({
    mutationFn: () =>
      post<{ suggestions: Array<{ id: string; name: string }> }>(`/api/wines/${wineId}/ai/food-pairings`, {}),
    onSuccess: onDone,
    onError: (error) => {
      if (error instanceof ApiError && error.code === 'AI_NOT_CONFIGURED') showError(error, t('import.needAi'));
      else showError(error, t('errors.generic'));
    },
  });
  return (
    <Button
      variant='light'
      leftSection={<Sparkles size={16} />}
      loading={generate.isPending}
      onClick={() => generate.mutate()}
      w={{ base: '100%', xs: 'auto' }}
    >
      {t('wineDetail.generatePairings')}
    </Button>
  );
}

interface VintageCardProps {
  vintage: Vintage;
  wineId: string;
  currency: Currency;
  onEdit: () => void;
  onDelete: () => void;
  onAddBottle: () => void;
  onOpenBottle: (bottle: Bottle) => void;
  onMoveBottle: (bottle: Bottle) => void;
  onConsume: (bottle: Bottle) => void;
  onCancelOpen: (bottle: Bottle) => void;
  onEditBottle: (bottle: Bottle) => void;
  onDeleteBottle: (bottle: Bottle) => void;
  onUploadPhotos: (files: File[]) => void;
  onDeletePhoto: (photoId: string) => void;
  onRefresh: () => void;
}

function VintageCard(props: VintageCardProps) {
  const {
    vintage,
    wineId,
    currency,
    onEdit,
    onDelete,
    onAddBottle,
    onOpenBottle,
    onMoveBottle,
    onConsume,
    onCancelOpen,
    onEditBottle,
    onDeleteBottle,
    onUploadPhotos,
    onDeletePhoto,
  } = props;
  const { t, locale } = useI18n();
  const activeBottles = vintage.bottles.filter((bottle) => bottle.status === 'closed' || bottle.status === 'opened');
  const historyBottles = vintage.bottles.filter(
    (bottle) => bottle.status === 'consumed' || bottle.status === 'deleted',
  );

  return (
    <Card withBorder p={{ base: 'md', sm: 'lg' }} radius='md'>
      <Stack gap='md'>
        <Stack gap='sm'>
          <Group gap='xs' wrap='wrap' align='center'>
            <Title order={4}>{t('wineDetail.vintage', { year: vintage.year })}</Title>
            <Badge color={vintage.inStock > 0 ? 'teal' : 'gray'} variant='light' tt='none'>
              {t('wines.stock', { count: vintage.inStock })}
            </Badge>
            {vintage.openedCount > 0 && (
              <Badge color='orange' variant='light' tt='none'>
                {t('wines.opened', { count: vintage.openedCount })}
              </Badge>
            )}
          </Group>
          <ActionBar
            items={[
              {
                key: 'add-bottle',
                primary: true,
                node: (
                  <Button size='xs' leftSection={<Plus size={14} />} onClick={onAddBottle}>
                    {t('wineDetail.addBottle')}
                  </Button>
                ),
              },
              {
                key: 'edit',
                node: (
                  <Button size='xs' variant='light' leftSection={<Pencil size={14} />} onClick={onEdit}>
                    {t('common.edit')}
                  </Button>
                ),
              },
              {
                key: 'delete',
                node: (
                  <Button size='xs' variant='light' color='red' leftSection={<Trash2 size={14} />} onClick={onDelete}>
                    {t('common.delete')}
                  </Button>
                ),
              },
            ]}
          />
        </Stack>

        <SimpleGrid cols={{ base: 2, sm: 3, md: 6 }} spacing='sm'>
          {vintage.abv != null && (
            <InfoTile label={t('wineForm.abv')} value={`${formatNumber(vintage.abv, locale)}%`} />
          )}
          {vintage.barcode && <InfoTile label={t('wineDetail.barcode')} value={vintage.barcode} />}
          {vintage.avgPrice != null && (
            <InfoTile label={t('wines.avgPrice')} value={formatMoney(vintage.avgPrice, currency, locale)} />
          )}
          {vintage.drinkUntil && (
            <InfoTile label={t('wineDetail.drinkUntil')} value={formatDate(vintage.drinkUntil, locale)} />
          )}
          {vintage.rating != null && (
            <InfoTile label={t('wineDetail.rating')} value={`${formatNumber(vintage.rating, locale)}/10`} />
          )}
        </SimpleGrid>

        {vintage.comment && (
          <Stack gap={2}>
            <Text size='xs' c='dimmed' fw={600}>
              {t('wineDetail.comment')}
            </Text>
            <Text size='sm'>{vintage.comment}</Text>
          </Stack>
        )}
        {vintage.tastingNotes && (
          <Stack gap={2}>
            <Text size='xs' c='dimmed' fw={600}>
              {t('wineDetail.tastingNotes')}
            </Text>
            <Text size='sm' style={{ whiteSpace: 'pre-wrap' }}>
              {vintage.tastingNotes}
            </Text>
          </Stack>
        )}

        <VintageAiNotes vintage={vintage} wineId={wineId} onRefresh={props.onRefresh} />

        <Group gap='xs' wrap='wrap'>
          {vintage.photos.map((photo) => (
            <Card key={photo.id} withBorder padding={4} radius='sm' w={96}>
              <AspectRatio ratio={1}>
                <Image src={photo.thumbUrl} alt={`${vintage.year}`} className='wine-photo' />
              </AspectRatio>
              <Group justify='flex-end' mt={2}>
                <ActionIcon
                  size='xs'
                  color='red'
                  variant='subtle'
                  onClick={() => onDeletePhoto(photo.id)}
                  aria-label={t('common.delete')}
                >
                  <Trash2 size={12} />
                </ActionIcon>
              </Group>
            </Card>
          ))}
          <FileButton multiple accept='image/*' onChange={onUploadPhotos}>
            {(fileProps) => (
              <Button {...fileProps} variant='light' size='xs' leftSection={<ImagePlus size={14} />}>
                {t('wineDetail.addPhotos')}
              </Button>
            )}
          </FileButton>
        </Group>

        <Divider label={t('wineDetail.totalBottles')} labelPosition='left' />

        {activeBottles.length === 0 ? (
          <Text size='sm' c='dimmed'>
            {t('wineDetail.noBottles')}
          </Text>
        ) : (
          <Stack gap='sm'>
            {activeBottles.map((bottle) => (
              <Card key={bottle.id} withBorder padding='sm' radius='sm'>
                <Stack gap='sm'>
                  <Group gap='xs' wrap='wrap' align='center'>
                    <Badge color={bottle.status === 'opened' ? 'orange' : 'teal'} variant='light' tt='none'>
                      {bottleStatusLabel(bottle.status, locale)}
                    </Badge>
                    <Text size='sm' fw={600} style={{ overflowWrap: 'anywhere' }}>
                      {bottle.shelfName
                        ? `${bottle.shelfName}${bottle.cellLabel ? ` · ${bottle.cellLabel}` : ''}`
                        : t('wineDetail.notPlaced')}
                    </Text>
                  </Group>
                  <SimpleGrid cols={{ base: 2, sm: 3 }} spacing='sm'>
                    <InfoTile
                      label={t('wineDetail.effectivePrice')}
                      value={bottle.effectivePrice != null ? formatMoney(bottle.effectivePrice, currency, locale) : '—'}
                    />
                    <InfoTile
                      label={t('wineDetail.effectiveDrinkUntil')}
                      value={bottle.effectiveDrinkUntil ? formatDate(bottle.effectiveDrinkUntil, locale) : '—'}
                    />
                    {bottle.status === 'opened' && bottle.openedDrinkBy && (
                      <InfoTile
                        label={t('wineDetail.openBottle')}
                        value={t('wineDetail.openedUntil', { date: formatDate(bottle.openedDrinkBy, locale) })}
                      />
                    )}
                  </SimpleGrid>
                  {bottle.openReason && (
                    <Text size='xs' c='dimmed'>
                      {t('wineDetail.openReason')}: {bottle.openReason}
                    </Text>
                  )}
                  {bottle.sources.length > 0 && (
                    <Stack gap={4}>
                      <Text c='dimmed' size='xs' fw={600}>
                        {t('bottleDialog.source')}
                      </Text>
                      <Group gap={6} wrap='wrap'>
                        {bottle.sources.map((source) => (
                          <Badge key={source} variant='outline' color='grape' tt='none'>
                            {source}
                          </Badge>
                        ))}
                      </Group>
                    </Stack>
                  )}
                  {bottle.sourceNote && (
                    <Text size='xs' c='dimmed' style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                      {bottle.sourceNote}
                    </Text>
                  )}
                  <SimpleGrid cols={{ base: 2, sm: 5 }} spacing='xs'>
                    {bottle.status === 'closed' ? (
                      <Button size='xs' fullWidth onClick={() => onOpenBottle(bottle)}>
                        {t('wineDetail.openBottle')}
                      </Button>
                    ) : (
                      <Button size='xs' fullWidth variant='light' color='blue' onClick={() => onCancelOpen(bottle)}>
                        {t('wineDetail.cancelOpen')}
                      </Button>
                    )}
                    <Button size='xs' fullWidth variant='light' color='grape' onClick={() => onConsume(bottle)}>
                      {t('wineDetail.consumeBottle')}
                    </Button>
                    <Button size='xs' fullWidth variant='light' onClick={() => onEditBottle(bottle)}>
                      {t('common.edit')}
                    </Button>
                    <Button size='xs' fullWidth variant='light' onClick={() => onMoveBottle(bottle)}>
                      {t('wineDetail.moveBottle')}
                    </Button>
                    <Button size='xs' fullWidth variant='light' color='red' onClick={() => onDeleteBottle(bottle)}>
                      {t('wineDetail.deleteBottle')}
                    </Button>
                  </SimpleGrid>
                </Stack>
              </Card>
            ))}
          </Stack>
        )}

        {historyBottles.length > 0 && (
          <Stack gap={4}>
            <Text size='xs' c='dimmed' fw={600}>
              {t('wineDetail.bottleHistory')}
            </Text>
            {historyBottles.map((bottle) => (
              <Text key={bottle.id} size='xs' c='dimmed' style={{ overflowWrap: 'anywhere' }}>
                {bottleStatusLabel(bottle.status, locale)} · {bottle.shelfName ?? t('wineDetail.notPlaced')}
                {bottle.cellLabel ? ` · ${bottle.cellLabel}` : ''} ·{' '}
                {formatDateTime(bottle.consumedAt ?? bottle.deletedAt ?? bottle.createdAt, locale)}
              </Text>
            ))}
          </Stack>
        )}
      </Stack>
    </Card>
  );
}

function VintageAiNotes({ vintage, wineId, onRefresh }: { vintage: Vintage; wineId: string; onRefresh: () => void }) {
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const savedNotes = vintage.aiTastingNotes ?? '';
  const [text, setText] = useState(savedNotes);
  const hasSavedNotes = savedNotes.trim().length > 0;
  const hasChanges = text.trim() !== savedNotes.trim();

  useEffect(() => {
    setText(vintage.aiTastingNotes ?? '');
  }, [vintage.id, vintage.aiTastingNotes]);

  const invalidate = async () => {
    await queryClient.invalidateQueries({ queryKey: ['wine', wineId] });
    onRefresh();
  };

  const generate = useMutation({
    mutationFn: () => post<{ result: { aiTastingNotes: string } }>(`/api/vintages/${vintage.id}/ai/tasting-notes`, {}),
    onSuccess: async (result) => {
      setText(result.result.aiTastingNotes);
      await invalidate();
    },
    onError: (error) => {
      if (error instanceof ApiError && error.code === 'AI_NOT_CONFIGURED') showError(error, t('import.needAi'));
      else showError(error, t('errors.generic'));
    },
  });

  const save = useMutation({
    mutationFn: (value: string | null) => patch(`/api/vintages/${vintage.id}/ai-notes`, { aiTastingNotes: value }),
    onSuccess: async () => {
      showSuccess(t('common.saved'));
      await invalidate();
    },
    onError: (error) => showError(error, t('errors.generic')),
  });

  return (
    <Stack gap='xs'>
      <Group justify='space-between' align='flex-start' wrap='wrap' gap='xs'>
        <Text size='xs' c='dimmed' fw={600} pt={8}>
          {t('wineDetail.aiTastingNotes')}
        </Text>
        <Button
          size='xs'
          variant='light'
          leftSection={<Sparkles size={14} />}
          loading={generate.isPending}
          onClick={() => generate.mutate()}
          w={{ base: '100%', xs: 'auto' }}
        >
          {generate.isPending ? t('wineDetail.generating') : t('wineDetail.generateAiNotes')}
        </Button>
      </Group>
      <Textarea
        autosize
        minRows={2}
        value={text}
        onChange={(event) => setText(event.currentTarget.value)}
        placeholder={t('wineDetail.aiTastingNotes')}
      />
      {(hasChanges || hasSavedNotes) && (
        <Group gap='xs' w='100%'>
          <Button
            size='xs'
            variant='light'
            loading={save.isPending}
            disabled={!hasChanges}
            onClick={() => save.mutate(text.trim() || null)}
            w={{ base: '100%', xs: 'auto' }}
          >
            {t('wineDetail.saveNotes')}
          </Button>
          {hasSavedNotes && (
            <Button
              size='xs'
              variant='subtle'
              color='red'
              disabled={save.isPending}
              onClick={() => {
                setText('');
                save.mutate(null);
              }}
              w={{ base: '100%', xs: 'auto' }}
            >
              {t('wineDetail.deleteAiNotes')}
            </Button>
          )}
        </Group>
      )}
    </Stack>
  );
}
