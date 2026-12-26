import type { AiRecognizeDraft, VintageInput, WineInput } from '@stassiewine/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { Alert, Anchor, Badge, Card, Group, Stack, Text } from '@ui/core';
import { useMemo, useState } from 'react';
import { PageHeader } from '../components/PageHeader';
import { WineForm, type WineFormExtras } from '../components/WineForm';
import { draftInitialVintage, draftToInitialWine, parseAiDraft } from '../lib/aiDraft';
import { clearPendingAiPhotos, getPendingAiPhotos } from '../lib/aiDraftTransfer';
import { api, post } from '../lib/api';
import { useI18n } from '../lib/i18n';
import type { WineDetail } from '../lib/types';
import { showError, showSuccess } from '../lib/ui';

export const Route = createFileRoute('/_app/wines/new')({
  validateSearch: (search: Record<string, unknown>) => ({
    barcode: typeof search.barcode === 'string' && search.barcode ? search.barcode : undefined,
  }),
  component: NewWinePage,
});

/**
 * Черновик читается синхронно при первом рендере: WineForm инициализирует useForm один раз
 * при монтировании, поэтому асинхронный useEffect с setDraft уже не заполнил бы поля.
 */
function readStoredDraft(): AiRecognizeDraft | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem('sw_ai_draft');
    return raw ? parseAiDraft(JSON.parse(raw)) : null;
  } catch {
    window.sessionStorage.removeItem('sw_ai_draft');
    return null;
  }
}

function NewWinePage() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const search = Route.useSearch();
  const barcode = search.barcode ?? '';
  const [draft] = useState<AiRecognizeDraft | null>(readStoredDraft);
  const [initialPhotos] = useState<File[]>(() => (draft ? getPendingAiPhotos() : []));

  const initialWine = useMemo<Partial<WineInput> | undefined>(() => {
    if (!draft) return undefined;
    return draftToInitialWine(draft);
  }, [draft]);

  const initialVintage = useMemo(() => {
    if (draft) return draftInitialVintage(draft);
    if (barcode) return { barcode };
    return undefined;
  }, [draft, barcode]);

  const create = useMutation({
    mutationFn: async ({
      wine,
      vintage,
      extras,
    }: {
      wine: WineInput;
      vintage: VintageInput | null;
      extras: WineFormExtras;
    }) => {
      const result = await post<{ wine: WineDetail }>('/api/wines', wine);
      const wineId = result.wine.id;
      let vintageId: string | null = null;
      if (vintage) {
        const vintageResult = await post<{ wine: WineDetail }>(`/api/wines/${wineId}/vintages`, vintage);
        vintageId = vintageResult.wine.vintages.find((item) => item.year === vintage.year)?.id ?? null;
      }
      if (vintageId && extras.bottleCount > 0) {
        await post('/api/bottles/bulk', {
          vintageId,
          count: extras.bottleCount,
          shelfId: null,
          purchasePrice: extras.purchasePrice,
          drinkUntil: null,
          sources: extras.purchaseSources,
          sourceNote: extras.purchaseNote ?? undefined,
        });
      }
      for (const photo of extras.photos) {
        const formData = new FormData();
        formData.append('file', photo.file);
        await api(`/api/wines/${wineId}/photos?kind=${photo.kind}`, { method: 'POST', body: formData });
      }
      return result.wine;
    },
    onSuccess: async (wine) => {
      window.sessionStorage.removeItem('sw_ai_draft');
      clearPendingAiPhotos();
      showSuccess(t('wineForm.created'));
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['wines'] }),
        queryClient.invalidateQueries({ queryKey: ['bottles'] }),
        queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
        queryClient.invalidateQueries({ queryKey: ['history'] }),
        queryClient.invalidateQueries({ queryKey: ['shelves'] }),
      ]);
      await navigate({ to: '/wines/$wineId', params: { wineId: wine.id } });
    },
    onError: (error) => showError(error, t('errors.generic')),
  });

  return (
    <Stack gap='lg' w='100%'>
      <PageHeader title={t('wineForm.newTitle')} back={{ to: '/wines', label: t('common.back') }} />

      {draft && (
        <Alert
          color={draft.duplicateWineId ? 'orange' : 'blue'}
          title={draft.duplicateWineId ? t('wineForm.duplicateTitle') : t('wineForm.fromAi')}
        >
          <Stack gap='xs'>
            {draft.duplicateWineId && (
              <Group gap='xs' wrap='wrap'>
                <Text size='sm'>{t('wineForm.duplicateText', { name: draft.duplicateWineName ?? '' })}</Text>
                <Anchor
                  component={Link as any}
                  to='/wines/$wineId'
                  params={{ wineId: draft.duplicateWineId }}
                  size='sm'
                  fw={600}
                >
                  {t('wineForm.duplicateOpen')}
                </Anchor>
              </Group>
            )}
            {draft.missingFields.length > 0 && (
              <Text size='sm'>{t('wineForm.aiMissing', { fields: draft.missingFields.join(', ') })}</Text>
            )}
            <Group gap='xs'>
              {draft.missingFields.map((field) => (
                <Badge key={field} color='orange' variant='light'>
                  {field}
                </Badge>
              ))}
            </Group>
          </Stack>
        </Alert>
      )}

      {barcode && !draft && (
        <Alert color='blue'>
          <Text size='sm'>
            {t('wineForm.barcode')}: <strong>{barcode}</strong>
          </Text>
        </Alert>
      )}

      <Card withBorder p={{ base: 'md', sm: 'lg' }} radius='md'>
        <WineForm
          key={draft ? 'ai-draft' : 'manual'}
          mode='create'
          initial={initialWine}
          initialVintage={initialVintage}
          initialPhotos={initialPhotos}
          submitting={create.isPending}
          onSubmit={async (wine, vintage, extras) => {
            await create.mutateAsync({ wine, vintage, extras });
          }}
          onCancel={() => {
            clearPendingAiPhotos();
            void navigate({ to: '/wines', search: { country: undefined } });
          }}
        />
      </Card>
    </Stack>
  );
}
