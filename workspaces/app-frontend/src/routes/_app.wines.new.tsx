import { Alert, Anchor, Badge, Button, Group, Paper, Stack, Text, Title } from '@mantine/core';
import type { AiRecognizeDraft, VintageInput, WineInput } from '@stassiewine/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { useEffect, useMemo, useState } from 'react';
import { WineForm } from '../components/WineForm';
import { draftInitialVintage, draftToInitialWine } from '../lib/aiDraft';
import { post } from '../lib/api';
import { useI18n } from '../lib/i18n';
import type { WineDetail } from '../lib/types';
import { showError, showSuccess } from '../lib/ui';

export const Route = createFileRoute('/_app/wines/new')({
  validateSearch: (search: Record<string, unknown>) => ({
    barcode: typeof search.barcode === 'string' && search.barcode ? search.barcode : undefined,
  }),
  component: NewWinePage,
});

function NewWinePage() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const search = Route.useSearch();
  const barcode = search.barcode ?? '';
  const [draft, setDraft] = useState<AiRecognizeDraft | null>(null);

  useEffect(() => {
    try {
      const raw = window.sessionStorage.getItem('sw_ai_draft');
      if (raw) setDraft(JSON.parse(raw) as AiRecognizeDraft);
    } catch {
      setDraft(null);
    }
  }, []);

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
    mutationFn: async ({ wine, vintage }: { wine: WineInput; vintage: VintageInput | null }) => {
      const result = await post<{ wine: WineDetail }>('/api/wines', wine);
      if (vintage) {
        await post(`/api/wines/${result.wine.id}/vintages`, vintage);
      }
      return result.wine;
    },
    onSuccess: async (wine) => {
      window.sessionStorage.removeItem('sw_ai_draft');
      showSuccess(t('wineForm.created'));
      await queryClient.invalidateQueries({ queryKey: ['wines'] });
      await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      await navigate({ to: '/wines/$wineId', params: { wineId: wine.id } });
    },
    onError: (error) => showError(error, t('errors.generic')),
  });

  return (
    <Stack gap='lg'>
      <Group justify='space-between' align='center'>
        <Title order={2}>{t('wineForm.newTitle')}</Title>
        <Button component={Link as any} to='/wines' variant='subtle'>
          {t('common.back')}
        </Button>
      </Group>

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

      <Paper withBorder p='lg' radius='md'>
        <WineForm
          mode='create'
          initial={initialWine}
          initialVintage={initialVintage}
          submitting={create.isPending}
          onSubmit={async (wine, vintage) => {
            await create.mutateAsync({ wine, vintage });
          }}
          onCancel={() => void navigate({ to: '/wines' })}
        />
      </Paper>
    </Stack>
  );
}
