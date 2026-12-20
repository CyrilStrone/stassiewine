import {
  ActionIcon,
  Alert,
  Anchor,
  AspectRatio,
  Badge,
  Button,
  Card,
  Center,
  FileButton,
  Group,
  Image,
  List,
  Loader,
  Overlay,
  Paper,
  SimpleGrid,
  Stack,
  Text,
  TextInput,
  Title,
} from '@mantine/core';
import type { AiRecognizeDraft } from '@stassiewine/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { NumberField } from '../components/NumberField';
import { PageHeader } from '../components/PageHeader';
import { ImageUp, Search, Sparkles, Trash2 } from '../components/ui/icon';
import { draftToVintageInput, draftToWineInput, parseAiDraft } from '../lib/aiDraft';
import { clearPendingAiPhotos, setPendingAiPhotos } from '../lib/aiDraftTransfer';
import { ApiError, api, get, post, put } from '../lib/api';
import { countryName } from '../lib/countries';
import { formatDate, formatMoney, sweetnessLabel, wineTypeLabel } from '../lib/format';
import { useI18n } from '../lib/i18n';
import { useMe } from '../lib/queries';
import type { AiSettings, WineDetail } from '../lib/types';
import { showError, showSuccess } from '../lib/ui';

export const Route = createFileRoute('/_app/import')({
  validateSearch: (search: Record<string, unknown>): { wineId?: string } => ({
    wineId: typeof search.wineId === 'string' && search.wineId ? search.wineId : undefined,
  }),
  component: ImportPage,
});

function ImportPage() {
  const { t, locale } = useI18n();
  const user = useMe().data!;
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { wineId } = Route.useSearch();

  const [queryText, setQueryText] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const maxPhotos = 4;
  const fileInputResetRef = useRef<() => void>(() => {});
  const [previews, setPreviews] = useState<string[]>([]);
  const [draft, setDraft] = useState<AiRecognizeDraft | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [prefilledFor, setPrefilledFor] = useState<string | null>(null);
  const [bottleCount, setBottleCount] = useState<number | ''>(1);

  const aiSettings = useQuery({
    queryKey: ['ai-settings'],
    queryFn: () => get<{ settings: AiSettings }>('/api/ai/settings').then((result) => result.settings),
  });

  const wineQuery = useQuery({
    queryKey: ['wine', wineId],
    queryFn: () => get<{ wine: WineDetail }>(`/api/wines/${wineId}`).then((result) => result.wine),
    enabled: Boolean(wineId),
  });
  const wineParamTarget = wineId ? wineQuery.data : undefined;
  const duplicateFlow = !wineId && Boolean(draft?.duplicateWineId);
  const duplicateWineQuery = useQuery({
    queryKey: ['wine', draft?.duplicateWineId],
    queryFn: () => get<{ wine: WineDetail }>(`/api/wines/${draft?.duplicateWineId}`).then((result) => result.wine),
    enabled: duplicateFlow,
  });

  useEffect(() => {
    if (!wineParamTarget || prefilledFor === wineParamTarget.id) return;
    setQueryText(wineParamTarget.name);
    setPrefilledFor(wineParamTarget.id);
  }, [wineParamTarget, prefilledFor]);

  useEffect(() => {
    setBottleCount(1);
  }, [draft]);

  useEffect(() => {
    const urls = files.map((file) => URL.createObjectURL(file));
    setPreviews(urls);
    return () => {
      for (const url of urls) URL.revokeObjectURL(url);
    };
  }, [files]);

  const recognize = useMutation({
    mutationFn: async () => {
      const formData = new FormData();
      if (queryText.trim()) formData.append('query', queryText.trim());
      for (const file of files) formData.append('files', file);
      return api<{ draft: unknown }>('/api/ai/autofill', { method: 'POST', body: formData }).then((result) =>
        parseAiDraft(result.draft),
      );
    },
    onSuccess: (result) => {
      setErrorText(null);
      setDraft(result);
    },
    onError: (error) => {
      setDraft(null);
      if (error instanceof ApiError && error.code === 'AI_NOT_CONFIGURED') setErrorText(t('import.needAi'));
      else if (error instanceof ApiError) setErrorText(`${t('import.failed')}: ${error.message}`);
      else showError(error, t('import.failed'));
    },
  });

  const applyToWine = useMutation({
    mutationFn: async ({ target, bottles }: { target: WineDetail; bottles: number }) => {
      if (!draft) throw new Error('Missing wine or draft');
      await put(`/api/wines/${target.id}`, draftToWineInput(draft, target));
      const year = draft.vintage.year;
      let vintageId: string | null = null;
      if (year != null) {
        const existingVintage = target.vintages.find((vintage) => vintage.year === year) ?? null;
        const vintageInput = draftToVintageInput(draft, existingVintage);
        if (vintageInput) {
          if (existingVintage) {
            await put(`/api/vintages/${existingVintage.id}`, vintageInput);
            vintageId = existingVintage.id;
          } else {
            const result = await post<{ wine: WineDetail }>(`/api/wines/${target.id}/vintages`, vintageInput);
            vintageId = result.wine.vintages.find((vintage) => vintage.year === year)?.id ?? null;
          }
        }
      }
      if (vintageId && bottles > 0) {
        await post('/api/bottles/bulk', {
          vintageId,
          count: bottles,
          shelfId: null,
          purchasePrice: draft.vintage.price ?? null,
          drinkUntil: null,
          sources: draft.wine.boughtAt,
          sourceNote: draft.wine.sourceNote ?? undefined,
        });
      }
      for (const file of files) {
        const formData = new FormData();
        formData.append('file', file);
        await api(`/api/wines/${target.id}/photos?kind=face`, { method: 'POST', body: formData });
      }
      return { id: target.id, bottles: vintageId ? bottles : 0 };
    },
    onSuccess: async ({ id, bottles }) => {
      showSuccess(bottles > 0 ? t('import.appliedWithBottles', { count: bottles }) : t('import.applied'));
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['wine', id] }),
        queryClient.invalidateQueries({ queryKey: ['wines'] }),
        queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
        queryClient.invalidateQueries({ queryKey: ['history'] }),
        queryClient.invalidateQueries({ queryKey: ['shelves'] }),
        queryClient.invalidateQueries({ queryKey: ['dictionaries'] }),
      ]);
      await navigate({ to: '/wines/$wineId', params: { wineId: id } });
    },
    onError: (error) => showError(error, t('errors.generic')),
  });

  const startOver = () => {
    clearPendingAiPhotos();
    setFiles([]);
    setDraft(null);
    setErrorText(null);
    recognize.reset();
  };

  const removeFile = (index: number) => {
    setDraft(null);
    setErrorText(null);
    setFiles((current) => current.filter((_, i) => i !== index));
  };

  const applyDraft = async () => {
    if (!draft) return;
    window.sessionStorage.setItem('sw_ai_draft', JSON.stringify(draft));
    setPendingAiPhotos(files);
    showSuccess(t('import.result'));
    await navigate({ to: '/wines/new', search: {} } as any);
  };

  const configured = aiSettings.data?.configured ?? false;
  const canRecognize = (queryText.trim().length > 0 || files.length > 0) && (aiSettings.data == null || configured);

  const previewName = useMemo(() => {
    if (draft?.wine.name) return draft.wine.name;
    return queryText.trim();
  }, [draft, queryText]);

  return (
    <Stack gap='lg' maw={860} w='100%'>
      <PageHeader
        title={t('import.title')}
        description={
          wineParamTarget ? t('import.editingWine', { name: wineParamTarget.name }) : t('import.description')
        }
      />

      {aiSettings.data && !configured && (
        <Alert color='orange' title={t('settings.aiNotConfigured')}>
          <Stack gap='sm' align='flex-start'>
            <Text size='sm'>{t('import.needAi')}</Text>
            <Button component={Link as any} to='/settings' variant='light'>
              {t('import.goSettings')}
            </Button>
          </Stack>
        </Alert>
      )}

      <Paper withBorder p={{ base: 'md', sm: 'lg' }} radius='md'>
        <Stack gap='md'>
          <Stack gap={4}>
            <Title order={4}>{t('import.queryLabel')}</Title>
            <Text size='sm' c='dimmed'>
              {t('import.queryHint')}
            </Text>
          </Stack>
          <TextInput
            placeholder={t('import.queryPlaceholder')}
            aria-label={t('import.queryLabel')}
            value={queryText}
            onChange={(event) => setQueryText(event.currentTarget.value)}
            size='md'
            leftSection={<Search size={18} />}
          />
          <Stack gap='xs'>
            <Stack gap={2}>
              <Title order={5}>{t('import.upload')}</Title>
              <Text size='xs' c='dimmed'>
                {t('import.hint')}
              </Text>
              <Text size='xs' c='dimmed'>
                {t('import.aiNote')}
              </Text>
            </Stack>
            <FileButton
              multiple
              accept='image/*'
              disabled={files.length >= maxPhotos}
              resetRef={fileInputResetRef}
              onChange={(selected) => {
                fileInputResetRef.current?.();
                if (selected.length === 0) return;
                setDraft(null);
                setErrorText(null);
                setFiles((current) => [...current, ...selected].slice(0, maxPhotos));
              }}
            >
              {(props) => (
                <Button
                  {...props}
                  variant='light'
                  leftSection={<ImageUp size={16} />}
                  disabled={files.length >= maxPhotos}
                  w={{ base: '100%', xs: 'fit-content' }}
                >
                  {files.length === 0
                    ? t('import.upload')
                    : files.length >= maxPhotos
                      ? t('import.photosLimitReached', { max: maxPhotos })
                      : t('import.addMorePhotos', { count: files.length, max: maxPhotos })}
                </Button>
              )}
            </FileButton>
          </Stack>

          {previews.length > 0 && (
            <SimpleGrid cols={{ base: previews.length === 1 ? 1 : 2, sm: previews.length === 1 ? 1 : 4 }} spacing='sm'>
              {previews.map((url, index) => (
                <Card key={url} withBorder padding={4} radius='sm' pos='relative'>
                  <AspectRatio ratio={previews.length === 1 ? 16 / 10 : 1}>
                    <Image src={url} alt={`photo ${index + 1}`} className='wine-photo' />
                  </AspectRatio>
                  <ActionIcon
                    size='md'
                    color='red'
                    variant='filled'
                    pos='absolute'
                    top={10}
                    right={10}
                    style={{ zIndex: 2 }}
                    onClick={() => removeFile(index)}
                    aria-label={t('common.delete')}
                  >
                    <Trash2 size={16} />
                  </ActionIcon>
                </Card>
              ))}
            </SimpleGrid>
          )}

          {errorText && <Alert color='red'>{errorText}</Alert>}

          <Group gap='xs' w='100%'>
            <Button
              size='md'
              leftSection={<Sparkles size={18} />}
              loading={recognize.isPending}
              disabled={!canRecognize}
              onClick={() => {
                if (queryText.trim().length === 0 && files.length === 0) setErrorText(t('import.needPhoto'));
                else recognize.mutate();
              }}
              w={{ base: '100%', xs: 260 }}
            >
              {t('import.analyzeButton')}
            </Button>
            {(files.length > 0 || draft) && (
              <Button variant='subtle' onClick={startOver} w={{ base: '100%', xs: 'auto' }}>
                {t('import.startOver')}
              </Button>
            )}
          </Group>
          {files.length === 0 && !draft && queryText.trim().length === 0 && (
            <Text size='xs' c='dimmed'>
              {t('import.needInput')}
            </Text>
          )}
        </Stack>
      </Paper>

      {recognize.isPending && (
        <>
          <Overlay fixed zIndex={399} backgroundOpacity={0.82} blur={3} color='var(--mantine-color-body)' />
          <Center style={{ position: 'fixed', inset: 0, zIndex: 400, pointerEvents: 'none' }}>
            <Stack align='center' gap='md' p='md'>
              <Loader size='xl' type='dots' />
              <Title order={4}>{t('import.analyzing')}</Title>
              <Text c='dimmed' ta='center' maw={420}>
                {t('import.analyzingHint')}
              </Text>
            </Stack>
          </Center>
        </>
      )}

      {draft && (
        <Card withBorder p={{ base: 'md', sm: 'lg' }} radius='md'>
          <Stack gap='md'>
            <Group justify='space-between' wrap='wrap'>
              <Title order={4}>
                {t('import.result')}: {previewName}
              </Title>
              <Group gap='xs' wrap='wrap'>
                {draft.webSearchUsed ? (
                  <Badge color='teal' variant='light'>
                    {t('import.webUsed', { count: draft.webSources.length })}
                  </Badge>
                ) : (
                  <Badge color='gray' variant='light'>
                    {t('import.webNone')}
                  </Badge>
                )}
                {draft.missingFields.length > 0 && (
                  <Badge color='orange'>{t('import.missing', { fields: draft.missingFields.join(', ') })}</Badge>
                )}
              </Group>
            </Group>

            {duplicateFlow && (
              <Alert color='orange' title={t('import.duplicateTitle')}>
                <Stack gap='xs' align='flex-start'>
                  <Text size='sm'>{t('import.duplicateText', { name: draft.duplicateWineName ?? '' })}</Text>
                  <Button
                    component={Link as any}
                    to='/wines/$wineId'
                    params={{ wineId: draft.duplicateWineId }}
                    variant='light'
                    size='xs'
                  >
                    {t('import.openExisting')}
                  </Button>
                </Stack>
              </Alert>
            )}

            <SimpleGrid cols={{ base: 1, sm: 2 }}>
              <Stack gap='xs'>
                <Title order={5}>{t('wines.title')}</Title>
                <List spacing={4} size='sm'>
                  <List.Item>
                    {t('wineForm.name')}: <strong>{draft.wine.name ?? '—'}</strong>
                  </List.Item>
                  <List.Item>
                    {t('wineForm.type')}:{' '}
                    <strong>{draft.wine.type ? wineTypeLabel(draft.wine.type, locale) : '—'}</strong>
                  </List.Item>
                  <List.Item>
                    {t('wineForm.sweetness')}:{' '}
                    <strong>{draft.wine.sweetness ? sweetnessLabel(draft.wine.sweetness, locale) : '—'}</strong>
                  </List.Item>
                  <List.Item>
                    {t('wineForm.volumeMl')}: <strong>{draft.wine.volumeMl ?? '—'}</strong>
                  </List.Item>
                  <List.Item>
                    {t('wineForm.country')}:{' '}
                    <strong>{draft.wine.countryCode ? countryName(draft.wine.countryCode, locale) : '—'}</strong>
                  </List.Item>
                  <List.Item>
                    {t('wineForm.region')}: <strong>{draft.wine.region ?? '—'}</strong>
                  </List.Item>
                  <List.Item>
                    {t('wineForm.appellation')}: <strong>{draft.wine.appellation ?? '—'}</strong>
                  </List.Item>
                  <List.Item>
                    {t('wineForm.grapes')}:{' '}
                    <strong>{draft.wine.grapes.length > 0 ? draft.wine.grapes.join(', ') : '—'}</strong>
                  </List.Item>
                  <List.Item>
                    {t('wineForm.foods')}:{' '}
                    <strong>{draft.wine.foods.length > 0 ? draft.wine.foods.join(', ') : '—'}</strong>
                  </List.Item>
                  <List.Item>
                    {t('wineForm.attributes')}:{' '}
                    <strong>{draft.wine.attributes.length > 0 ? draft.wine.attributes.join(', ') : '—'}</strong>
                  </List.Item>
                  <List.Item>
                    {t('wineForm.vineyards')}:{' '}
                    <strong>{draft.wine.vineyards.length > 0 ? draft.wine.vineyards.join(', ') : '—'}</strong>
                  </List.Item>
                  <List.Item>
                    {t('wineForm.sources')}:{' '}
                    <strong>{draft.wine.boughtAt.length > 0 ? draft.wine.boughtAt.join(', ') : '—'}</strong>
                  </List.Item>
                  <List.Item>
                    {t('wineForm.sourceNote')}: <strong>{draft.wine.sourceNote ?? '—'}</strong>
                  </List.Item>
                  <List.Item>
                    {t('wineForm.note')}: {draft.wine.note ?? '—'}
                  </List.Item>
                </List>
              </Stack>
              <Stack gap='xs'>
                <Title order={5}>{t('wineDetail.chooseVintage')}</Title>
                <List spacing={4} size='sm'>
                  <List.Item>
                    {t('wineForm.year')}: <strong>{draft.vintage.year ?? '—'}</strong>
                  </List.Item>
                  <List.Item>
                    {t('wineForm.abv')}: <strong>{draft.vintage.abv ?? '—'}</strong>
                  </List.Item>
                  <List.Item>
                    {t('wineForm.barcode')}: <strong>{draft.vintage.barcode ?? '—'}</strong>
                  </List.Item>
                  <List.Item>
                    {t('wineForm.price')}:{' '}
                    <strong>
                      {draft.vintage.price != null ? formatMoney(draft.vintage.price, user.currency, locale) : '—'}
                    </strong>
                  </List.Item>
                  <List.Item>
                    {t('wineForm.drinkUntil')}:{' '}
                    <strong>{draft.vintage.drinkUntil ? formatDate(draft.vintage.drinkUntil, locale) : '—'}</strong>
                  </List.Item>
                  <List.Item>
                    {t('wineForm.comment')}: {draft.vintage.comment ?? '—'}
                  </List.Item>
                  <List.Item>
                    {t('wineForm.tastingNotes')}: {draft.vintage.tastingNotes ?? '—'}
                  </List.Item>
                </List>
                {draft.webSources.length > 0 && (
                  <Stack gap={4}>
                    <Title order={6}>{t('import.sources')}</Title>
                    <List spacing={2} size='xs'>
                      {draft.webSources.map((source) => (
                        <List.Item key={source.url}>
                          <Anchor href={source.url} target='_blank' rel='noopener noreferrer' size='xs'>
                            {source.title}
                          </Anchor>
                        </List.Item>
                      ))}
                    </List>
                  </Stack>
                )}
              </Stack>
            </SimpleGrid>

            <Alert variant='light' color='gray'>
              {t('import.resultHint')}
            </Alert>

            {duplicateFlow && (
              <Stack gap='xs'>
                {draft.vintage.year != null ? (
                  <>
                    <NumberField
                      label={t('import.bottleCount')}
                      min={0}
                      max={500}
                      allowDecimal={false}
                      value={bottleCount}
                      onChange={(value) => setBottleCount(value ?? '')}
                    />
                    <Text size='xs' c='dimmed'>
                      {t('import.bottleCountHint', { year: draft.vintage.year })}
                    </Text>
                  </>
                ) : (
                  <Text size='xs' c='dimmed'>
                    {t('import.noYearHint')}
                  </Text>
                )}
              </Stack>
            )}

            <Group gap='xs' w='100%'>
              {wineParamTarget ? (
                <Button
                  loading={applyToWine.isPending}
                  onClick={() => applyToWine.mutate({ target: wineParamTarget, bottles: 0 })}
                  w={{ base: '100%', xs: 'auto' }}
                >
                  {t('import.applyToWine')}
                </Button>
              ) : duplicateFlow ? (
                <>
                  <Button
                    loading={applyToWine.isPending}
                    disabled={!duplicateWineQuery.data}
                    onClick={() => {
                      if (!duplicateWineQuery.data) return;
                      const bottles =
                        draft.vintage.year != null
                          ? Math.max(0, Math.min(500, Math.floor(Number(bottleCount || 0))))
                          : 0;
                      applyToWine.mutate({ target: duplicateWineQuery.data, bottles });
                    }}
                    w={{ base: '100%', xs: 'auto' }}
                  >
                    {draft.vintage.year != null && Number(bottleCount || 0) > 0
                      ? t('import.addToExisting', { name: draft.duplicateWineName ?? '' })
                      : t('import.updateExisting', { name: draft.duplicateWineName ?? '' })}
                  </Button>
                  <Button variant='light' onClick={() => void applyDraft()} w={{ base: '100%', xs: 'auto' }}>
                    {t('import.createSeparate')}
                  </Button>
                </>
              ) : (
                <Button onClick={() => void applyDraft()} w={{ base: '100%', xs: 'auto' }}>
                  {t('import.use')}
                </Button>
              )}
              <Button variant='subtle' onClick={startOver} w={{ base: '100%', xs: 'auto' }}>
                {t('import.startOver')}
              </Button>
            </Group>
          </Stack>
        </Card>
      )}
    </Stack>
  );
}
