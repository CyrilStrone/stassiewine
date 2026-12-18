import {
  ActionIcon,
  Alert,
  Badge,
  Button,
  Card,
  Divider,
  FileButton,
  Group,
  Image,
  Loader,
  Paper,
  Select,
  SimpleGrid,
  Stack,
  Text,
  Textarea,
  Title,
  Tooltip,
} from '@mantine/core';
import { modals } from '@mantine/modals';
import { type Currency, PHOTO_KIND_LABELS, PHOTO_KINDS, type PhotoKind } from '@stassiewine/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { AddBottleModal, MoveBottleModal, OpenBottleModal } from '../components/BottleDialogs';
import { Bot, ImagePlus, Pencil, Plus, Sparkles, Trash2 } from '../components/ui/icon';
import { VintageModal } from '../components/VintageModal';
import { WineForm } from '../components/WineForm';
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
  const [vintageModal, setVintageModal] = useState<{ opened: boolean; vintage: Vintage | null }>({
    opened: false,
    vintage: null,
  });
  const [addBottle, setAddBottle] = useState<{ opened: boolean; vintageId: string | null }>({
    opened: false,
    vintageId: null,
  });
  const [openBottle, setOpenBottle] = useState<Bottle | null>(null);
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
    mutationFn: (input: Parameters<typeof put>[1]) => put<{ wine: WineDetail }>(`/api/wines/${wineId}`, input),
    onSuccess: async (result) => {
      showSuccess(t('wineForm.updated'));
      setEditOpened(false);
      await refresh(result.wine);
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

  const confirmConsume = (bottle: Bottle) => {
    modals.openConfirmModal({
      title: t('wineDetail.consumeBottle'),
      children: (
        <Text size='sm'>
          {bottle.wineName} · {bottle.year}
        </Text>
      ),
      labels: { confirm: t('common.confirm'), cancel: t('common.cancel') },
      onConfirm: () => bottleAction.mutate({ action: 'consume', bottleId: bottle.id }),
    });
  };

  const confirmDeleteBottle = (bottle: Bottle) => {
    modals.openConfirmModal({
      title: t('wineDetail.deleteBottle'),
      children: (
        <Text size='sm'>
          {bottle.wineName} · {bottle.year}
        </Text>
      ),
      labels: { confirm: t('common.delete'), cancel: t('common.cancel') },
      confirmProps: { color: 'red' },
      onConfirm: () => bottleAction.mutate({ action: 'delete', bottleId: bottle.id }),
    });
  };

  const winePhotoKinds = PHOTO_KINDS.filter((kind) => kind !== 'vintage');

  return (
    <Stack gap='lg'>
      <Group justify='space-between' align='flex-start' wrap='wrap'>
        <Stack gap={4}>
          <Button component={Link as any} to='/wines' variant='subtle' size='xs' w='fit-content' px={0}>
            {t('common.back')}
          </Button>
          <Title order={2}>{wine.name}</Title>
          <Group gap={6} wrap='wrap'>
            <Badge variant='light'>{wineTypeLabel(wine.type, locale)}</Badge>
            <Badge variant='outline'>{sweetnessLabel(wine.sweetness, locale)}</Badge>
            {wine.volumeMl && <Badge variant='outline'>{wine.volumeMl} ml</Badge>}
            {wine.countryCode && <Badge variant='outline'>{countryName(wine.countryCode, locale)}</Badge>}
            {wine.regionName && <Badge variant='outline'>{wine.regionName}</Badge>}
            {wine.appellationName && <Badge variant='outline'>{wine.appellationName}</Badge>}
          </Group>
        </Stack>
        <Group gap='xs'>
          <Button
            component={Link as any}
            to='/import'
            search={{ wineId: wine.id }}
            variant='light'
            leftSection={<Sparkles size={16} />}
          >
            {t('wineDetail.aiFill')}
          </Button>
          <Button variant='light' leftSection={<Pencil size={16} />} onClick={() => setEditOpened(true)}>
            {t('common.edit')}
          </Button>
          <Button
            color='red'
            variant='light'
            leftSection={<Trash2 size={16} />}
            onClick={confirmDeleteWine}
            loading={deleteWine.isPending}
          >
            {t('wineDetail.deleteWine')}
          </Button>
        </Group>
      </Group>

      <SimpleGrid cols={{ base: 1, md: 2 }} style={{ alignItems: 'flex-start' }}>
        <Card withBorder padding='lg' radius='md'>
          <Stack gap='sm'>
            <Title order={4}>{t('common.more')}</Title>
            {wine.grapes.length > 0 && (
              <Group gap={6}>
                <Text size='sm' fw={600}>
                  {t('wineForm.grapes')}:
                </Text>
                {wine.grapes.map((grape) => (
                  <Badge key={grape} variant='light'>
                    {grape}
                  </Badge>
                ))}
              </Group>
            )}
            {wine.foods.length > 0 && (
              <Group gap={6}>
                <Text size='sm' fw={600}>
                  {t('wineForm.foods')}:
                </Text>
                {wine.foods.map((food) => (
                  <Badge key={food} variant='light' color='teal'>
                    {food}
                  </Badge>
                ))}
              </Group>
            )}
            {wine.attributes.length > 0 && (
              <Group gap={6}>
                <Text size='sm' fw={600}>
                  {t('wineForm.attributes')}:
                </Text>
                {wine.attributes.map((attribute) => (
                  <Badge key={attribute} variant='outline'>
                    {attribute}
                  </Badge>
                ))}
              </Group>
            )}
            {wine.sources.length > 0 && (
              <Group gap={6}>
                <Text size='sm' fw={600}>
                  {t('wineForm.sources')}:
                </Text>
                {wine.sources.map((source) => (
                  <Badge key={source} variant='outline' color='grape'>
                    {source}
                  </Badge>
                ))}
              </Group>
            )}
            {wine.vineyards.length > 0 && (
              <Group gap={6}>
                <Text size='sm' fw={600}>
                  {t('wineForm.vineyards')}:
                </Text>
                {wine.vineyards.map((vineyard) => (
                  <Badge key={vineyard} variant='outline' color='green'>
                    {vineyard}
                  </Badge>
                ))}
              </Group>
            )}
            {wine.sourceNote && (
              <Stack gap={2}>
                <Text size='sm' fw={600}>
                  {t('wineForm.sourceNote')}
                </Text>
                <Text size='sm'>{wine.sourceNote}</Text>
              </Stack>
            )}
            {wine.note && (
              <Stack gap={2}>
                <Text size='sm' fw={600}>
                  {t('wineForm.note')}
                </Text>
                <Text size='sm'>{wine.note}</Text>
              </Stack>
            )}
            <Divider />
            <SimpleGrid cols={3}>
              <Stack gap={0}>
                <Text size='xs' c='dimmed'>
                  {t('wineDetail.totalBottles')}
                </Text>
                <Text fw={700}>{wine.inStock}</Text>
              </Stack>
              <Stack gap={0}>
                <Text size='xs' c='dimmed'>
                  {t('wines.rating')}
                </Text>
                <Text fw={700}>{wine.avgRating != null ? formatNumber(wine.avgRating, locale) : '—'}</Text>
              </Stack>
              <Stack gap={0}>
                <Text size='xs' c='dimmed'>
                  {t('wines.avgPrice')}
                </Text>
                <Text fw={700}>{wine.avgPrice != null ? formatMoney(wine.avgPrice, user.currency, locale) : '—'}</Text>
              </Stack>
            </SimpleGrid>
          </Stack>
        </Card>

        <Card withBorder padding='lg' radius='md'>
          <Stack gap='sm'>
            <Group justify='space-between'>
              <Title order={4}>{t('wineDetail.addPhotos')}</Title>
              {wine.photos.length > 0 && <Badge variant='light'>{wine.photos.length}</Badge>}
            </Group>
            <Group align='flex-end' wrap='wrap'>
              <Select
                label={t('wineDetail.photoKind')}
                data={winePhotoKinds.map((kind) => ({ value: kind, label: PHOTO_KIND_LABELS[kind] }))}
                value={photoKind}
                onChange={(value) => value && setPhotoKind(value as PhotoKind)}
                allowDeselect={false}
                w={220}
              />
              <FileButton multiple accept='image/*' onChange={(files) => void uploadPhotos(files, { wine: true })}>
                {(props) => (
                  <Button {...props} variant='light' leftSection={<ImagePlus size={16} />} loading={uploading}>
                    {uploading ? t('wineDetail.uploading') : t('wineDetail.addPhotos')}
                  </Button>
                )}
              </FileButton>
            </Group>
            {wine.photos.length > 0 ? (
              <SimpleGrid cols={{ base: 2, sm: 4 }}>
                {wine.photos.map((photo) => (
                  <Card key={photo.id} withBorder padding={4} radius='sm'>
                    <Image src={photo.thumbUrl} alt={photo.kind} h={100} className='wine-photo' />
                    <Group justify='space-between' mt={4} gap={2}>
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
              <Text size='sm' c='dimmed'>
                {t('wineForm.photosHint')}
              </Text>
            )}
          </Stack>
        </Card>
      </SimpleGrid>

      <Card withBorder padding='lg' radius='md'>
        <Stack gap='sm'>
          <Group justify='space-between' wrap='wrap'>
            <Title order={4}>
              {t('wineDetail.foodSuggestions')} <Bot size={18} style={{ verticalAlign: 'middle' }} />
            </Title>
            <AiPairingsButton wineId={wine.id} onDone={() => void refresh()} />
          </Group>
          {wine.foodSuggestions.length === 0 ? (
            <Text size='sm' c='dimmed'>
              {t('wineDetail.generatePairings')}
            </Text>
          ) : (
            <Group gap='xs'>
              {wine.foodSuggestions.map((suggestion) => (
                <Group
                  key={suggestion.id}
                  gap={4}
                  wrap='nowrap'
                  p={4}
                  style={{ border: '1px solid var(--mantine-color-default-border)', borderRadius: 8 }}
                >
                  <Text size='sm'>{suggestion.name}</Text>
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
                </Group>
              ))}
            </Group>
          )}
        </Stack>
      </Card>

      <Group justify='space-between' align='center' wrap='wrap'>
        <Title order={3}>{t('wines.vintages')}</Title>
        <Group gap='xs'>
          <Button
            variant='light'
            leftSection={<Plus size={16} />}
            onClick={() => setAddBottle({ opened: true, vintageId: null })}
          >
            {t('wineDetail.addBottle')}
          </Button>
          <Button leftSection={<Plus size={16} />} onClick={() => setVintageModal({ opened: true, vintage: null })}>
            {t('wineDetail.addVintage')}
          </Button>
        </Group>
      </Group>

      {wine.vintages.length === 0 ? (
        <Alert variant='light'>{t('wineDetail.noVintages')}</Alert>
      ) : (
        wine.vintages.map((vintage) => (
          <VintageCard
            key={vintage.id}
            vintage={vintage}
            onEdit={() => setVintageModal({ opened: true, vintage })}
            onDelete={() => confirmDeleteVintage(vintage)}
            onAddBottle={() => setAddBottle({ opened: true, vintageId: vintage.id })}
            onOpenBottle={setOpenBottle}
            onMoveBottle={setMoveBottle}
            onConsume={confirmConsume}
            onCancelOpen={(bottle) => bottleAction.mutate({ action: 'cancel-open', bottleId: bottle.id })}
            onDeleteBottle={confirmDeleteBottle}
            onUploadPhotos={(files) => void uploadPhotos(files, { vintageId: vintage.id })}
            onDeletePhoto={(photoId) => deletePhoto.mutate(photoId)}
            onRefresh={() => void refresh()}
            wineId={wine.id}
            currency={user.currency}
          />
        ))
      )}

      {editOpened && (
        <Paper withBorder p='lg' radius='md'>
          <Stack>
            <Group justify='space-between'>
              <Title order={4}>{t('wineForm.editTitle')}</Title>
              <Button variant='subtle' onClick={() => setEditOpened(false)}>
                {t('common.cancel')}
              </Button>
            </Group>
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
              submitting={updateWine.isPending}
              onSubmit={async (input) => {
                await updateWine.mutateAsync(input);
              }}
              onCancel={() => setEditOpened(false)}
            />
          </Stack>
        </Paper>
      )}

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
    <Card withBorder padding='lg' radius='md'>
      <Stack gap='md'>
        <Group justify='space-between' align='flex-start' wrap='wrap'>
          <Stack gap={4}>
            <Group gap='xs' wrap='wrap'>
              <Title order={4}>{t('wineDetail.vintage', { year: vintage.year })}</Title>
              <Badge color={vintage.inStock > 0 ? 'teal' : 'gray'} variant='light'>
                {t('wines.stock', { count: vintage.inStock })}
              </Badge>
              {vintage.openedCount > 0 && (
                <Badge color='orange' variant='light'>
                  {t('wines.opened', { count: vintage.openedCount })}
                </Badge>
              )}
            </Group>
            <Group gap='md' wrap='wrap'>
              {vintage.abv != null && (
                <Text size='sm'>
                  {t('wineForm.abv')}: <strong>{formatNumber(vintage.abv, locale)}%</strong>
                </Text>
              )}
              {vintage.barcode && (
                <Text size='sm'>
                  {t('wineDetail.barcode')}: <strong>{vintage.barcode}</strong>
                </Text>
              )}
              {vintage.price != null && (
                <Text size='sm'>
                  {t('wineDetail.price')}: <strong>{formatMoney(vintage.price, currency, locale)}</strong>
                </Text>
              )}
              {vintage.avgPrice != null && (
                <Text size='sm'>
                  {t('wines.avgPrice')}: <strong>{formatMoney(vintage.avgPrice, currency, locale)}</strong>
                </Text>
              )}
              {vintage.drinkUntil && (
                <Text size='sm'>
                  {t('wineDetail.drinkUntil')}: <strong>{formatDate(vintage.drinkUntil, locale)}</strong>
                </Text>
              )}
              {vintage.rating != null && (
                <Text size='sm'>
                  {t('wineDetail.rating')}: <strong>{formatNumber(vintage.rating, locale)}/10</strong>
                </Text>
              )}
            </Group>
          </Stack>
          <Group gap='xs'>
            <Button variant='light' size='xs' leftSection={<Plus size={14} />} onClick={onAddBottle}>
              {t('wineDetail.addBottle')}
            </Button>
            <Button variant='default' size='xs' leftSection={<Pencil size={14} />} onClick={onEdit}>
              {t('common.edit')}
            </Button>
            <Button variant='light' color='red' size='xs' leftSection={<Trash2 size={14} />} onClick={onDelete}>
              {t('common.delete')}
            </Button>
          </Group>
        </Group>

        {vintage.comment && (
          <Stack gap={2}>
            <Text size='sm' fw={600}>
              {t('wineDetail.comment')}
            </Text>
            <Text size='sm'>{vintage.comment}</Text>
          </Stack>
        )}
        {vintage.tastingNotes && (
          <Stack gap={2}>
            <Text size='sm' fw={600}>
              {t('wineDetail.tastingNotes')}
            </Text>
            <Text size='sm' style={{ whiteSpace: 'pre-wrap' }}>
              {vintage.tastingNotes}
            </Text>
          </Stack>
        )}

        <VintageAiNotes vintage={vintage} wineId={wineId} onRefresh={props.onRefresh} />

        <Stack gap='xs'>
          <Group gap='xs' wrap='wrap'>
            {vintage.photos.map((photo) => (
              <Card key={photo.id} withBorder padding={4} radius='sm' w={120}>
                <Image src={photo.thumbUrl} alt={`${vintage.year}`} h={80} className='wine-photo' />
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
        </Stack>

        <Divider label={t('wineDetail.totalBottles')} />

        {activeBottles.length === 0 ? (
          <Text size='sm' c='dimmed'>
            {t('wineDetail.noBottles')}
          </Text>
        ) : (
          <Stack gap='xs'>
            {activeBottles.map((bottle) => (
              <Card key={bottle.id} withBorder padding='sm' radius='sm'>
                <Group justify='space-between' align='flex-start' wrap='wrap'>
                  <Stack gap={4}>
                    <Group gap='xs' wrap='wrap'>
                      <Badge color={bottle.status === 'opened' ? 'orange' : 'teal'} variant='light'>
                        {bottleStatusLabel(bottle.status, locale)}
                      </Badge>
                      <Text size='sm'>
                        {bottle.shelfName ? (
                          <>
                            {t('wineDetail.shelf')}: <strong>{bottle.shelfName}</strong>
                            {bottle.cellLabel ? ` · ${bottle.cellLabel}` : ''}
                          </>
                        ) : (
                          t('wineDetail.notPlaced')
                        )}
                      </Text>
                    </Group>
                    <Group gap='md' wrap='wrap'>
                      <Text size='xs' c='dimmed'>
                        {t('wineDetail.effectivePrice')}:{' '}
                        {bottle.effectivePrice != null ? formatMoney(bottle.effectivePrice, currency, locale) : '—'}
                      </Text>
                      <Text size='xs' c='dimmed'>
                        {t('wineDetail.effectiveDrinkUntil')}:{' '}
                        {bottle.effectiveDrinkUntil ? formatDate(bottle.effectiveDrinkUntil, locale) : '—'}
                      </Text>
                      {bottle.status === 'opened' && bottle.openedDrinkBy && (
                        <Badge size='xs' color='orange' variant='outline'>
                          {t('wineDetail.openedUntil', { date: formatDate(bottle.openedDrinkBy, locale) })}
                        </Badge>
                      )}
                    </Group>
                    {bottle.openReason && (
                      <Text size='xs' c='dimmed'>
                        {t('wineDetail.openReason')}: {bottle.openReason}
                      </Text>
                    )}
                  </Stack>
                  <Group gap={6} wrap='wrap'>
                    {bottle.status === 'closed' && (
                      <Button size='compact-xs' onClick={() => onOpenBottle(bottle)}>
                        {t('wineDetail.openBottle')}
                      </Button>
                    )}
                    {bottle.status === 'opened' && (
                      <Button size='compact-xs' variant='light' color='blue' onClick={() => onCancelOpen(bottle)}>
                        {t('wineDetail.cancelOpen')}
                      </Button>
                    )}
                    <Button size='compact-xs' variant='light' color='grape' onClick={() => onConsume(bottle)}>
                      {t('wineDetail.consumeBottle')}
                    </Button>
                    <Button size='compact-xs' variant='light' onClick={() => onMoveBottle(bottle)}>
                      {t('wineDetail.moveBottle')}
                    </Button>
                    <Tooltip label={t('wineDetail.deleteBottle')}>
                      <ActionIcon
                        size='sm'
                        color='red'
                        variant='subtle'
                        onClick={() => onDeleteBottle(bottle)}
                        aria-label={t('wineDetail.deleteBottle')}
                      >
                        <Trash2 size={14} />
                      </ActionIcon>
                    </Tooltip>
                  </Group>
                </Group>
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
              <Text key={bottle.id} size='xs' c='dimmed'>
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
  const [text, setText] = useState(vintage.aiTastingNotes ?? '');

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
      <Group justify='space-between' wrap='wrap'>
        <Text size='sm' fw={600}>
          {t('wineDetail.aiTastingNotes')}
        </Text>
        <Group gap='xs'>
          <Button
            size='xs'
            variant='light'
            leftSection={<Sparkles size={14} />}
            loading={generate.isPending}
            onClick={() => generate.mutate()}
          >
            {generate.isPending ? t('wineDetail.generating') : t('wineDetail.generateAiNotes')}
          </Button>
        </Group>
      </Group>
      <Textarea
        autosize
        minRows={2}
        value={text}
        onChange={(event) => setText(event.currentTarget.value)}
        placeholder={t('wineDetail.aiTastingNotes')}
      />
      <Group gap='xs'>
        <Button size='xs' variant='light' loading={save.isPending} onClick={() => save.mutate(text.trim() || null)}>
          {t('wineDetail.saveNotes')}
        </Button>
        <Button
          size='xs'
          variant='subtle'
          color='red'
          onClick={() => {
            setText('');
            save.mutate(null);
          }}
        >
          {t('wineDetail.deleteAiNotes')}
        </Button>
      </Group>
    </Stack>
  );
}
