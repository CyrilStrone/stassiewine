import { Dropdown, Label, Separator } from '@heroui/react';
import { type Currency, type PhotoKind, WINE_PHOTO_KINDS } from '@stassiewine/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import {
  Accordion,
  ActionIcon,
  Alert,
  AspectRatio,
  Badge,
  Button,
  Card,
  Collapse,
  Divider,
  Group,
  Image,
  Loader,
  Modal,
  SimpleGrid,
  Stack,
  Text,
  Title,
} from '@ui/core';
import { useDisclosure } from '@ui/hooks';
import { modals } from '@ui/modals';
import { useState } from 'react';
import { ActionBar } from '../components/ActionBar';
import { AddPhotosModal, type SelectedPhoto } from '../components/AddPhotosModal';
import { BackButton } from '../components/BackButton';
import {
  AddBottleModal,
  ConsumeBottleModal,
  EditBottleModal,
  MoveBottleModal,
  OpenBottleModal,
} from '../components/BottleDialogs';
import { InfoTile } from '../components/InfoTile';
import { PageHeader } from '../components/PageHeader';
import { WineDetailPageSkeleton } from '../components/PageSkeletons';
import { PhotoKindSelect } from '../components/PhotoKindSelect';
import { PhotoLightbox } from '../components/PhotoLightbox';
import { PhotoSectionHeader } from '../components/PhotoSectionHeader';
import {
  Bot,
  ChevronDown,
  Ellipsis,
  ImagePlus,
  Move,
  Pencil,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
} from '../components/ui/icon';
import { VintageModal } from '../components/VintageModal';
import { WineBackdrop } from '../components/WineBackdrop';
import { WineForm } from '../components/WineForm';
import { ApiError, api, del, get, patch, post, put } from '../lib/api';
import { countryName } from '../lib/countries';
import {
  bottleStatusLabel,
  formatDate,
  formatDateTime,
  formatMoney,
  formatNumber,
  formatVolume,
  photoKindLabel,
  sweetnessLabel,
  wineTypeLabel,
} from '../lib/format';
import { useI18n } from '../lib/i18n';
import { useMe } from '../lib/queries';
import type { Bottle, Photo, ShelfListItem, Vintage, WineDetail } from '../lib/types';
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
  const aiSettings = useQuery({
    queryKey: ['ai-settings'],
    queryFn: () => get<{ settings: { configured: boolean } }>('/api/ai/settings').then((result) => result.settings),
  });
  const wine = wineQuery.data;
  const shelves = shelvesQuery.data ?? [];

  const [editOpened, setEditOpened] = useState(false);
  const [photoViewer, setPhotoViewer] = useState<{ photos: Photo[]; index: number } | null>(null);
  const [vintageModal, setVintageModal] = useState<{ opened: boolean; vintage: Vintage | null }>({
    opened: false,
    vintage: null,
  });
  const [addBottle, setAddBottle] = useState<{ opened: boolean; vintageId: string | null }>({
    opened: false,
    vintageId: null,
  });
  const [openBottle, setOpenBottle] = useState<Bottle | null>(null);
  const [consumeBottle, setConsumeBottle] = useState<Bottle | null>(null);
  const [editBottle, setEditBottle] = useState<Bottle | null>(null);
  const [moveBottle, setMoveBottle] = useState<Bottle | null>(null);
  const [photoTarget, setPhotoTarget] = useState<{ type: 'wine' } | { type: 'vintage'; vintageId: string } | null>(
    null,
  );

  const refresh = async (updated?: WineDetail) => {
    if (updated) queryClient.setQueryData(['wine', wineId], updated);
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['wine', wineId] }),
      queryClient.invalidateQueries({ queryKey: ['wines'] }),
      queryClient.invalidateQueries({ queryKey: ['bottles'] }),
      queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
      queryClient.invalidateQueries({ queryKey: ['shelves'] }),
      queryClient.invalidateQueries({ queryKey: ['shelf'] }),
      queryClient.invalidateQueries({ queryKey: ['history'] }),
    ]);
  };

  const updateWine = useMutation({
    mutationFn: async ({ input }: { input: Parameters<typeof put>[1] }) =>
      (await put<{ wine: WineDetail }>(`/api/wines/${wineId}`, input)).wine,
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
      await navigate({ to: '/wines', search: { country: undefined } });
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
    mutationFn: ({ action, bottleId }: { action: 'cancel-open' | 'delete'; bottleId: string }) => {
      if (action === 'cancel-open') return post(`/api/bottles/${bottleId}/cancel-open`, {});
      return del(`/api/bottles/${bottleId}`, { note: null });
    },
    onSuccess: async (_data, variables) => {
      showSuccess(variables.action === 'delete' ? t('common.deleted') : t('wineDetail.openCancelled'));
      await refresh();
    },
    onError: (error) => showError(error, t('errors.generic')),
  });

  const deletePhoto = useMutation({
    mutationFn: (photoId: string) => del(`/api/photos/${photoId}`),
    onSuccess: async () => {
      showSuccess(t('common.deleted'));
      await refresh();
    },
    onError: (error) => showError(error, t('errors.generic')),
  });

  const updatePhotoKind = useMutation({
    mutationFn: ({ photoId, kind }: { photoId: string; kind: PhotoKind }) =>
      patch<{ photo: Photo }>(`/api/photos/${photoId}`, { kind }),
    onSuccess: async () => {
      await refresh();
    },
    onError: (error) => showError(error, t('errors.generic')),
  });

  const uploadPhotos = async (items: SelectedPhoto[], target: { wine?: boolean; vintageId?: string }) => {
    if (items.length === 0) return;
    try {
      for (const item of items) {
        const formData = new FormData();
        formData.append('file', item.file);
        const url = target.wine
          ? `/api/wines/${wineId}/photos?kind=${item.kind}`
          : `/api/vintages/${target.vintageId}/photos`;
        await api(url, { method: 'POST', body: formData });
      }
      await refresh();
    } catch (error) {
      showError(error, t('errors.generic'));
      throw error;
    }
  };

  if (wineQuery.isLoading) {
    return <WineDetailPageSkeleton />;
  }
  if (wineQuery.isError || !wine) {
    return (
      <Stack>
        <Alert color='red'>{t('wines.notFound')}</Alert>
        <BackButton to='/wines' label={t('common.back')} search={{}} />
      </Stack>
    );
  }

  const confirmDeleteWine = () => {
    modals.openConfirmModal({
      title: t('wineDetail.deleteWine'),
      children: <Text size='sm'>{t('wineDetail.confirmDeleteWine')}</Text>,
      labels: { confirm: t('common.delete'), cancel: t('common.cancel') },
      confirmProps: { color: 'red', variant: 'light' },
      onConfirm: () => deleteWine.mutate(),
    });
  };

  const confirmDeleteVintage = (vintage: Vintage) => {
    modals.openConfirmModal({
      title: t('wineDetail.deleteVintage'),
      children: <Text size='sm'>{t('wineDetail.confirmDeleteVintage')}</Text>,
      labels: { confirm: t('common.delete'), cancel: t('common.cancel') },
      confirmProps: { color: 'red', variant: 'light' },
      onConfirm: () => deleteVintage.mutate(vintage.id),
    });
  };

  const bottleLabel = (bottle: Bottle) => {
    const year = bottle.year ?? wine.vintages.find((vintage) => vintage.id === bottle.vintageId)?.year;
    return year ? `${wine.name} · ${year}` : wine.name;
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
      confirmProps: { color: 'red', variant: 'light' },
      onConfirm: () => bottleAction.mutate({ action: 'delete', bottleId: bottle.id }),
    });
  };

  const confirmCancelOpen = (bottle: Bottle) => {
    modals.openConfirmModal({
      title: t('wineDetail.cancelOpen'),
      children: (
        <Stack gap={4}>
          <Text size='sm' fw={600}>
            {bottleLabel(bottle)}
          </Text>
          <Text size='sm' c='dimmed'>
            {t('wineDetail.confirmCancelOpen')}
          </Text>
        </Stack>
      ),
      labels: { confirm: t('wineDetail.cancelOpen'), cancel: t('common.cancel') },
      confirmProps: { color: 'orange', variant: 'light' },
      onConfirm: () => bottleAction.mutate({ action: 'cancel-open', bottleId: bottle.id }),
    });
  };

  const confirmDeletePhoto = (photo: Photo) => {
    modals.openConfirmModal({
      title: t('common.delete'),
      children: <Text size='sm'>{t('wineDetail.confirmDeletePhoto')}</Text>,
      labels: { confirm: t('common.delete'), cancel: t('common.cancel') },
      confirmProps: { color: 'red', variant: 'light' },
      onConfirm: () => deletePhoto.mutate(photo.id),
    });
  };

  return (
    <Stack gap='lg' className='relative isolate'>
      <WineBackdrop countryCode={wine.countryCode} />
      <PageHeader
        title={wine.name}
        back={{ to: '/wines', label: t('common.back') }}
        actions={[
          ...(editOpened
            ? []
            : [
                {
                  key: 'edit',
                  label: t('common.edit'),
                  icon: <Pencil size={18} />,
                  primary: true,
                  variant: 'light' as const,
                  onClick: () => setEditOpened(true),
                },
              ]),
          {
            key: 'delete',
            label: t('wineDetail.deleteWine'),
            icon: <Trash2 size={18} />,
            color: 'red',
            variant: 'light' as const,
            loading: deleteWine.isPending,
            onClick: confirmDeleteWine,
          },
        ]}
      />

      <Stack gap='md'>
        <Group gap={6} wrap='wrap'>
          <Badge variant='light' tt='none'>
            {wineTypeLabel(wine.type, locale)}
          </Badge>
          <Badge variant='outline' tt='none'>
            {sweetnessLabel(wine.sweetness, locale)}
          </Badge>
          {wine.volumeMl && (
            <Badge variant='outline' tt='none'>
              {formatVolume(wine.volumeMl, locale)}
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

        <Accordion multiple variant='separated' defaultValue={['info']} chevronPosition='right'>
          <Accordion.Item value='info'>
            <Accordion.Control>
              <Text fw={600} size='md'>
                {t('wineDetail.about')}
              </Text>
            </Accordion.Control>
            <Accordion.Panel>
              <Stack gap='md'>
                {(wine.grapes.length > 0 ||
                  wine.foods.length > 0 ||
                  wine.attributes.length > 0 ||
                  wine.vineyards.length > 0) && (
                  <Stack gap='xs'>
                    {wine.grapes.length > 0 && (
                      <Group gap='sm' align='flex-start' wrap='wrap'>
                        <Text size='xs' c='dimmed' fw={600} miw={130}>
                          {t('wineForm.grapes')}
                        </Text>
                        <Group gap={6} wrap='wrap' style={{ flex: 1 }}>
                          {wine.grapes.map((grape) => (
                            <Badge key={grape} variant='light' tt='none'>
                              {grape}
                            </Badge>
                          ))}
                        </Group>
                      </Group>
                    )}
                    {wine.foods.length > 0 && (
                      <Group gap='sm' align='flex-start' wrap='wrap'>
                        <Text size='xs' c='dimmed' fw={600} miw={130}>
                          {t('wineForm.foods')}
                        </Text>
                        <Group gap={6} wrap='wrap' style={{ flex: 1 }}>
                          {wine.foods.map((food) => (
                            <Badge key={food} variant='light' color='teal' tt='none'>
                              {food}
                            </Badge>
                          ))}
                        </Group>
                      </Group>
                    )}
                    {wine.attributes.length > 0 && (
                      <Group gap='sm' align='flex-start' wrap='wrap'>
                        <Text size='xs' c='dimmed' fw={600} miw={130}>
                          {t('wineForm.attributes')}
                        </Text>
                        <Group gap={6} wrap='wrap' style={{ flex: 1 }}>
                          {wine.attributes.map((attribute) => (
                            <Badge key={attribute} variant='outline' tt='none'>
                              {attribute}
                            </Badge>
                          ))}
                        </Group>
                      </Group>
                    )}
                    {wine.vineyards.length > 0 && (
                      <Group gap='sm' align='flex-start' wrap='wrap'>
                        <Text size='xs' c='dimmed' fw={600} miw={130}>
                          {t('wineForm.vineyards')}
                        </Text>
                        <Group gap={6} wrap='wrap' style={{ flex: 1 }}>
                          {wine.vineyards.map((vineyard) => (
                            <Badge key={vineyard} variant='outline' color='green' tt='none'>
                              {vineyard}
                            </Badge>
                          ))}
                        </Group>
                      </Group>
                    )}
                  </Stack>
                )}

                {wine.note && (
                  <Group gap='sm' align='flex-start' wrap='wrap'>
                    <Text size='xs' c='dimmed' fw={600} miw={130}>
                      {t('wineForm.note')}
                    </Text>
                    <Text size='sm' lh={1.55} style={{ whiteSpace: 'pre-wrap', flex: 1, minWidth: 200 }}>
                      {wine.note}
                    </Text>
                  </Group>
                )}

                <Divider />
                <Group gap='xl' wrap='wrap'>
                  <InfoTile label={t('wineDetail.totalBottles')} value={wine.inStock} />
                  <InfoTile label={t('wineDetail.sealedBottles')} value={wine.sealedCount} />
                  <InfoTile label={t('wineDetail.openedBottles')} value={wine.openedCount} />
                  <InfoTile
                    label={t('wines.rating')}
                    value={wine.avgRating != null ? formatNumber(wine.avgRating, locale) : '—'}
                  />
                  <InfoTile
                    label={t('wines.avgPrice')}
                    value={wine.avgPrice != null ? formatMoney(wine.avgPrice, user.currency, locale) : '—'}
                  />
                </Group>
              </Stack>
            </Accordion.Panel>
          </Accordion.Item>
        </Accordion>

        <Stack gap='sm'>
          <PhotoSectionHeader count={wine.photos.length} onAdd={() => setPhotoTarget({ type: 'wine' })} />
          {wine.photos.length > 0 ? (
            <Group gap='xs' wrap='wrap'>
              {wine.photos.map((photo, index) => (
                <div
                  key={photo.id}
                  className='relative w-[148px] rounded-xl border border-[var(--border)] bg-[var(--surface)] p-2'
                >
                  <div className='relative'>
                    <AspectRatio ratio={4 / 3}>
                      <Image
                        src={photo.thumbUrl}
                        alt={photoKindLabel(photo.kind, locale)}
                        className='wine-photo'
                        style={{ cursor: 'zoom-in' }}
                        onClick={() => setPhotoViewer({ photos: wine.photos, index })}
                      />
                    </AspectRatio>
                    <ActionIcon
                      size='xs'
                      color='red'
                      variant='light'
                      className='!h-7 !w-7'
                      pos='absolute'
                      top={6}
                      right={6}
                      onClick={() => confirmDeletePhoto(photo)}
                      aria-label={t('common.delete')}
                      title={t('common.delete')}
                    >
                      <Trash2 size={12} />
                    </ActionIcon>
                  </div>
                  <div className='mt-1.5'>
                    <PhotoKindSelect
                      kinds={WINE_PHOTO_KINDS}
                      value={photo.kind}
                      onChange={(kind) => updatePhotoKind.mutate({ photoId: photo.id, kind })}
                      ariaLabel={t('wineDetail.photoKind')}
                      disabled={updatePhotoKind.isPending}
                    />
                  </div>
                </div>
              ))}
            </Group>
          ) : (
            <div className='rounded-xl border border-dashed border-[var(--border)] bg-[var(--surface)] p-3'>
              <Group gap='sm' wrap='wrap'>
                <ImagePlus size={20} opacity={0.45} />
                <Text size='xs' c='dimmed'>
                  {t('wineForm.photosHint')}
                </Text>
              </Group>
            </div>
          )}
        </Stack>
      </Stack>

      <Stack gap='sm'>
        <Group justify='space-between' align='flex-start' wrap='wrap' gap='sm'>
          <Group gap='xs' align='center'>
            <Bot size={18} />
            <Title order={4}>{t('wineDetail.foodSuggestions')}</Title>
          </Group>
          {aiSettings.data?.configured && <AiPairingsButton wineId={wine.id} onDone={() => void refresh()} />}
        </Group>
        {aiSettings.isLoading ? (
          <Loader size='sm' />
        ) : !aiSettings.data?.configured ? (
          <Group gap='sm' wrap='wrap' align='center'>
            <Text size='sm' c='dimmed'>
              {t('import.needAi')}
            </Text>
            <Button component={Link as any} to='/settings/ai' variant='light' size='xs'>
              {t('import.goSettings')}
            </Button>
          </Group>
        ) : wine.foodSuggestions.length > 0 ? (
          <Card withBorder p='xs'>
            <div className='divide-y divide-[var(--border)]'>
              {wine.foodSuggestions.map((suggestion) => (
                <FoodSuggestionRow key={suggestion.id} suggestion={suggestion} refresh={refresh} />
              ))}
            </div>
          </Card>
        ) : null}
      </Stack>

      <Group justify='space-between' align='center' wrap='wrap' gap='sm'>
        <Group gap='xs' align='center'>
          <Title order={3}>{t('wines.vintages')}</Title>
          <Badge variant='light' size='sm'>
            {wine.vintages.length}
          </Badge>
        </Group>
        <ActionBar
          items={[
            {
              key: 'add-vintage',
              label: t('wineDetail.addVintage'),
              icon: <Plus size={18} />,
              primary: true,
              variant: 'filled',
              onClick: () => setVintageModal({ opened: true, vintage: null }),
            },
          ]}
        />
      </Group>

      {wine.vintages.length === 0 ? (
        <Alert variant='light'>{t('wineDetail.noVintages')}</Alert>
      ) : (
        <Accordion
          multiple
          variant='separated'
          chevronPosition='right'
          defaultValue={wine.vintages[0] ? [wine.vintages[0].id] : []}
        >
          {wine.vintages.map((vintage) => (
            <VintageCard
              key={vintage.id}
              vintage={vintage}
              currency={user.currency}
              onEdit={() => setVintageModal({ opened: true, vintage })}
              onDelete={() => confirmDeleteVintage(vintage)}
              onAddBottle={() => setAddBottle({ opened: true, vintageId: vintage.id })}
              onOpenBottle={setOpenBottle}
              onMoveBottle={setMoveBottle}
              onConsume={setConsumeBottle}
              onCancelOpen={confirmCancelOpen}
              onEditBottle={setEditBottle}
              onDeleteBottle={confirmDeleteBottle}
              onAddPhotos={() => setPhotoTarget({ type: 'vintage', vintageId: vintage.id })}
              onDeletePhoto={confirmDeletePhoto}
              onViewPhoto={(photos, index) => setPhotoViewer({ photos, index })}
            />
          ))}
        </Accordion>
      )}

      <Modal
        opened={editOpened}
        onClose={() => setEditOpened(false)}
        title={t('wineForm.editTitle')}
        size='lg'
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
            vineyards: wine.vineyards,
            note: wine.note,
          }}
          submitting={updateWine.isPending}
          onSubmit={async (input) => {
            await updateWine.mutateAsync({ input });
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
      <PhotoLightbox
        photos={photoViewer?.photos ?? []}
        index={photoViewer?.index ?? null}
        onClose={() => setPhotoViewer(null)}
        onIndexChange={(index) => setPhotoViewer((current) => (current ? { ...current, index } : current))}
      />
      <AddPhotosModal
        opened={photoTarget !== null}
        kinds={photoTarget?.type === 'vintage' ? ['vintage'] : WINE_PHOTO_KINDS}
        onClose={() => setPhotoTarget(null)}
        onAdd={async (photos) => {
          const target = photoTarget;
          if (!target) return;
          if (target.type === 'wine') await uploadPhotos(photos, { wine: true });
          else await uploadPhotos(photos, { vintageId: target.vintageId });
        }}
      />
    </Stack>
  );
}

function FoodSuggestionRow({
  suggestion,
  refresh,
}: {
  suggestion: { id: string; name: string };
  refresh: () => Promise<void>;
}) {
  const { t } = useI18n();
  const accept = useMutation({
    mutationFn: () => post(`/api/food-suggestions/${suggestion.id}/accept`, {}),
    onSuccess: async () => {
      showSuccess(t('common.saved'));
      await refresh();
    },
    onError: (error) => showError(error, t('errors.generic')),
  });
  const remove = useMutation({
    mutationFn: () => del(`/api/food-suggestions/${suggestion.id}`),
    onSuccess: async () => {
      await refresh();
    },
    onError: (error) => showError(error, t('errors.generic')),
  });
  return (
    <div className='px-2 py-2'>
      <Group justify='space-between' align='center' wrap='wrap' gap='xs'>
        <Text size='sm' fw={600} style={{ flex: '1 1 140px' }}>
          {suggestion.name}
        </Text>
        <Group gap='xs' wrap='wrap'>
          <Button
            size='compact-xs'
            variant='light'
            color='teal'
            loading={accept.isPending}
            disabled={remove.isPending}
            onClick={() => accept.mutate()}
          >
            {t('wineDetail.acceptPairing')}
          </Button>
          <Button
            size='compact-xs'
            variant='light'
            color='red'
            loading={remove.isPending}
            disabled={accept.isPending}
            onClick={() => remove.mutate()}
          >
            {t('wineDetail.removePairing')}
          </Button>
        </Group>
      </Group>
    </div>
  );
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
      style={{ marginLeft: 'auto' }}
    >
      {t('wineDetail.generatePairings')}
    </Button>
  );
}

interface VintageCardProps {
  vintage: Vintage;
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
  onAddPhotos: () => void;
  onDeletePhoto: (photo: Photo) => void;
  onViewPhoto: (photos: Photo[], index: number) => void;
}

function VintageCard(props: VintageCardProps) {
  const {
    vintage,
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
    onAddPhotos,
    onDeletePhoto,
    onViewPhoto,
  } = props;
  const { t, locale } = useI18n();
  const [historyOpened, { toggle: toggleHistory }] = useDisclosure(false);
  const activeBottles = vintage.bottles.filter((bottle) => bottle.status === 'closed' || bottle.status === 'opened');
  const historyBottles = vintage.bottles.filter(
    (bottle) => bottle.status === 'consumed' || bottle.status === 'deleted',
  );
  const metrics = [
    {
      label: t('wineForm.abv'),
      value: vintage.abv != null ? `${formatNumber(vintage.abv, locale)}%` : '—',
    },
    { label: t('wineDetail.barcode'), value: vintage.barcode ?? '—' },
    {
      label: t('wines.avgPrice'),
      value: vintage.avgPrice != null ? formatMoney(vintage.avgPrice, currency, locale) : '—',
    },
    {
      label: t('wineDetail.drinkUntil'),
      value: vintage.drinkUntil ? formatDate(vintage.drinkUntil, locale) : '—',
    },
    {
      label: t('wineDetail.rating'),
      value: vintage.rating != null ? `${formatNumber(vintage.rating, locale)}/10` : '—',
    },
  ];

  return (
    <Accordion.Item value={vintage.id}>
      <Accordion.Control>
        <Group gap='sm' wrap='wrap' align='center'>
          <Text fw={700} size='xl' lh={1}>
            {vintage.year}
          </Text>
          <Badge color={vintage.inStock > 0 ? 'teal' : 'gray'} variant='light' tt='none'>
            {t('wines.stock', { count: vintage.inStock })}
          </Badge>
          {vintage.openedCount > 0 && (
            <Badge color='orange' variant='light' tt='none'>
              {t('wines.opened', { count: vintage.openedCount })}
            </Badge>
          )}
        </Group>
      </Accordion.Control>
      <Accordion.Panel>
        <Stack gap='md'>
          <Group justify='flex-end' gap='xs' wrap='wrap'>
            <Button size='sm' leftSection={<Plus size={14} />} onClick={onAddBottle}>
              {t('wineDetail.addBottle')}
            </Button>
            <Dropdown>
              <ActionIcon
                size='sm'
                variant='light'
                aria-label={t('common.actions')}
                title={t('common.actions')}
                className='row-actions-trigger'
              >
                <Ellipsis size={16} />
              </ActionIcon>
              <Dropdown.Popover placement='bottom end'>
                <Dropdown.Menu
                  onAction={(key) => {
                    if (key === 'edit') onEdit();
                    else if (key === 'delete') onDelete();
                  }}
                >
                  <Dropdown.Item id='edit' textValue={t('common.edit')}>
                    <Pencil size={14} />
                    <Label>{t('common.edit')}</Label>
                  </Dropdown.Item>
                  <Separator />
                  <Dropdown.Item id='delete' textValue={t('common.delete')} variant='danger'>
                    <Trash2 size={14} />
                    <Label>{t('common.delete')}</Label>
                  </Dropdown.Item>
                </Dropdown.Menu>
              </Dropdown.Popover>
            </Dropdown>
          </Group>

          <SimpleGrid cols={{ base: 2, sm: 3, lg: 5 }} spacing='xs'>
            {metrics.map((metric, index) => (
              <div
                key={metric.label}
                className={`min-w-0 rounded-xl bg-[var(--background-secondary)] px-3 py-2.5${
                  index === metrics.length - 1 ? ' col-span-2 sm:col-span-1' : ''
                }`}
              >
                <InfoTile label={metric.label} value={metric.value} />
              </div>
            ))}
          </SimpleGrid>

          {(vintage.comment || vintage.tastingNotes) && (
            <Stack gap='sm'>
              {vintage.comment && (
                <div className='grid gap-1 sm:grid-cols-[130px_minmax(0,1fr)] sm:gap-3'>
                  <Text size='xs' c='dimmed' fw={600}>
                    {t('wineDetail.comment')}
                  </Text>
                  <Text size='sm' lh={1.55} style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                    {vintage.comment}
                  </Text>
                </div>
              )}
              {vintage.tastingNotes && (
                <div className='grid gap-1 sm:grid-cols-[130px_minmax(0,1fr)] sm:gap-3'>
                  <Text size='xs' c='dimmed' fw={600}>
                    {t('wineDetail.tastingNotes')}
                  </Text>
                  <Text size='sm' lh={1.55} style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                    {vintage.tastingNotes}
                  </Text>
                </div>
              )}
            </Stack>
          )}

          <Group gap='xs' wrap='wrap' align='flex-start'>
            {vintage.photos.map((photo, index) => (
              <div
                key={photo.id}
                className='relative w-20 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-1'
              >
                <AspectRatio ratio={1}>
                  <Image
                    src={photo.thumbUrl}
                    alt={photoKindLabel(photo.kind, locale)}
                    className='wine-photo'
                    style={{ cursor: 'zoom-in' }}
                    onClick={() => onViewPhoto(vintage.photos, index)}
                  />
                </AspectRatio>
                <ActionIcon
                  size='xs'
                  color='red'
                  variant='light'
                  className='!h-6 !w-6'
                  pos='absolute'
                  top={4}
                  right={4}
                  onClick={() => onDeletePhoto(photo)}
                  aria-label={t('common.delete')}
                  title={t('common.delete')}
                >
                  <Trash2 size={12} />
                </ActionIcon>
              </div>
            ))}
            <button
              type='button'
              onClick={onAddPhotos}
              aria-label={t('wineDetail.addPhotos')}
              title={t('wineDetail.addPhotos')}
              className='flex h-20 w-20 cursor-pointer items-center justify-center rounded-xl border border-dashed border-[var(--border)] bg-[var(--background-secondary)] text-[var(--muted)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]'
            >
              <ImagePlus size={20} />
            </button>
          </Group>

          <Stack gap='sm'>
            <Group gap='xs' align='center'>
              <Title order={5}>{t('wineDetail.bottles')}</Title>
              <Badge variant='light' size='sm' tt='none'>
                {activeBottles.length}
              </Badge>
            </Group>

            {activeBottles.length === 0 ? (
              <Text size='sm' c='dimmed'>
                {t('wineDetail.noBottles')}
              </Text>
            ) : (
              <div className='divide-y divide-[var(--border)]'>
                {activeBottles.map((bottle) => (
                  <div
                    key={bottle.id}
                    className='flex flex-col gap-3 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-start sm:justify-between'
                  >
                    <Stack gap={6} className='min-w-0 flex-1'>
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
                      <Group gap='lg' wrap='wrap'>
                        <InfoTile
                          label={t('wineDetail.effectivePrice')}
                          value={
                            bottle.effectivePrice != null ? formatMoney(bottle.effectivePrice, currency, locale) : '—'
                          }
                        />
                        <InfoTile
                          label={t('wineDetail.effectiveDrinkUntil')}
                          value={formatDate(
                            bottle.status === 'opened' && bottle.openedDrinkBy
                              ? bottle.openedDrinkBy
                              : bottle.effectiveDrinkUntil,
                            locale,
                          )}
                        />
                      </Group>
                      {bottle.openReason && (
                        <Text size='xs' c='dimmed'>
                          {t('wineDetail.openReason')}: {bottle.openReason}
                        </Text>
                      )}
                      {bottle.sources.length > 0 && (
                        <Group gap={4} wrap='wrap' align='center'>
                          <Text size='xs' c='dimmed'>
                            {t('bottleDialog.source')}:
                          </Text>
                          {bottle.sources.map((source) => (
                            <Badge key={source} variant='outline' color='grape' size='xs' tt='none'>
                              {source}
                            </Badge>
                          ))}
                        </Group>
                      )}
                      {bottle.sourceNote && (
                        <Text size='xs' c='dimmed' style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                          {bottle.sourceNote}
                        </Text>
                      )}
                    </Stack>

                    <Group gap='xs' wrap='wrap' align='center' style={{ flexShrink: 0 }}>
                      {bottle.status === 'closed' ? (
                        <>
                          <Button size='xs' onClick={() => onOpenBottle(bottle)}>
                            {t('wineDetail.openBottle')}
                          </Button>
                          <Button size='xs' variant='light' color='grape' onClick={() => onConsume(bottle)}>
                            {t('wineDetail.consumeClosed')}
                          </Button>
                        </>
                      ) : (
                        <Button size='xs' onClick={() => onConsume(bottle)}>
                          {t('wineDetail.consumeBottle')}
                        </Button>
                      )}
                      <Dropdown>
                        <ActionIcon
                          size='xs'
                          variant='light'
                          aria-label={t('common.actions')}
                          title={t('common.actions')}
                          className='row-actions-trigger'
                        >
                          <Ellipsis size={16} />
                        </ActionIcon>
                        <Dropdown.Popover placement='bottom end'>
                          <Dropdown.Menu
                            onAction={(key) => {
                              if (key === 'cancel-open') onCancelOpen(bottle);
                              else if (key === 'edit') onEditBottle(bottle);
                              else if (key === 'move') onMoveBottle(bottle);
                              else if (key === 'delete') onDeleteBottle(bottle);
                            }}
                          >
                            {bottle.status === 'opened' && (
                              <Dropdown.Item id='cancel-open' textValue={t('wineDetail.cancelOpen')}>
                                <RotateCcw size={14} />
                                <Label>{t('wineDetail.cancelOpen')}</Label>
                              </Dropdown.Item>
                            )}
                            <Dropdown.Item id='edit' textValue={t('common.edit')}>
                              <Pencil size={14} />
                              <Label>{t('common.edit')}</Label>
                            </Dropdown.Item>
                            <Dropdown.Item id='move' textValue={t('wineDetail.moveBottle')}>
                              <Move size={14} />
                              <Label>{t('wineDetail.moveBottle')}</Label>
                            </Dropdown.Item>
                            <Separator />
                            <Dropdown.Item id='delete' textValue={t('wineDetail.deleteBottle')} variant='danger'>
                              <Trash2 size={14} />
                              <Label>{t('wineDetail.deleteBottle')}</Label>
                            </Dropdown.Item>
                          </Dropdown.Menu>
                        </Dropdown.Popover>
                      </Dropdown>
                    </Group>
                  </div>
                ))}
              </div>
            )}
          </Stack>

          {historyBottles.length > 0 && (
            <div className='border-t border-[var(--border)] pt-3'>
              <button
                type='button'
                onClick={toggleHistory}
                aria-expanded={historyOpened}
                className='flex w-full cursor-pointer items-center justify-between gap-2 text-left text-xs font-semibold text-[var(--muted)] transition hover:text-[var(--foreground)]'
              >
                <span>
                  {t('wineDetail.bottleHistory')} ({historyBottles.length})
                </span>
                <ChevronDown
                  size={16}
                  className={historyOpened ? 'rotate-180 transition-transform' : 'transition-transform'}
                />
              </button>
              <Collapse expanded={historyOpened}>
                <Stack gap={6} mt='sm'>
                  {historyBottles.map((bottle) => (
                    <Group key={bottle.id} gap='xs' wrap='wrap' align='center'>
                      <Badge size='xs' variant='light' color={bottle.status === 'deleted' ? 'gray' : 'teal'} tt='none'>
                        {bottleStatusLabel(bottle.status, locale)}
                      </Badge>
                      <Text size='xs' c='dimmed' style={{ overflowWrap: 'anywhere' }}>
                        {bottle.shelfName ?? t('wineDetail.notPlaced')}
                        {bottle.cellLabel ? ` · ${bottle.cellLabel}` : ''} ·{' '}
                        {formatDateTime(bottle.consumedAt ?? bottle.deletedAt ?? bottle.createdAt, locale)}
                      </Text>
                    </Group>
                  ))}
                </Stack>
              </Collapse>
            </div>
          )}
        </Stack>
      </Accordion.Panel>
    </Accordion.Item>
  );
}
