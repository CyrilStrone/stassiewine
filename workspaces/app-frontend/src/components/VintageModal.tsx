import { Button, Modal, NumberInput, SimpleGrid, Stack, Textarea, TextInput } from '@mantine/core';
import { DateInput } from '@mantine/dates';
import { useForm } from '@mantine/form';
import type { VintageInput } from '@stassiewine/contracts';
import { useMutation } from '@tanstack/react-query';
import { useEffect } from 'react';
import { post, put } from '../lib/api';
import { useI18n } from '../lib/i18n';
import type { Vintage, WineDetail } from '../lib/types';
import { showError, showSuccess } from '../lib/ui';

interface VintageFormValues {
  year: number | '';
  abv: number | '';
  barcode: string;
  price: number | '';
  drinkUntil: string | null;
  rating: number | '';
  comment: string;
  tastingNotes: string;
}

interface VintageModalProps {
  opened: boolean;
  wineId: string;
  vintage: Vintage | null;
  onClose: () => void;
  onSaved: (wine: WineDetail) => void;
}

export function VintageModal({ opened: modalOpened, wineId, vintage, onClose, onSaved }: VintageModalProps) {
  const { t } = useI18n();
  const form = useForm<VintageFormValues>({
    initialValues: {
      year: '',
      abv: '',
      barcode: '',
      price: '',
      drinkUntil: null,
      rating: '',
      comment: '',
      tastingNotes: '',
    },
    validate: {
      year: (value) => (value === '' || value == null ? t('wineForm.year') : null),
    },
  });

  useEffect(() => {
    if (!modalOpened) return;
    if (vintage) {
      form.setValues({
        year: vintage.year,
        abv: vintage.abv ?? '',
        barcode: vintage.barcode ?? '',
        price: vintage.price ?? '',
        drinkUntil: vintage.drinkUntil,
        rating: vintage.rating ?? '',
        comment: vintage.comment ?? '',
        tastingNotes: vintage.tastingNotes ?? '',
      });
    } else {
      form.setValues({
        year: '',
        abv: '',
        barcode: '',
        price: '',
        drinkUntil: null,
        rating: '',
        comment: '',
        tastingNotes: '',
      });
    }
    form.resetDirty();
    form.clearErrors();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modalOpened, vintage?.id]);

  const save = useMutation({
    mutationFn: (input: VintageInput) =>
      vintage
        ? put<{ wine: WineDetail }>(`/api/vintages/${vintage.id}`, input)
        : post<{ wine: WineDetail }>(`/api/wines/${wineId}/vintages`, input),
    onSuccess: (result) => {
      showSuccess(vintage ? t('wineDetail.vintageSaved') : t('wineDetail.vintageCreated'));
      onSaved(result.wine);
      onClose();
    },
    onError: (error) => showError(error, t('errors.generic')),
  });

  const submit = () => {
    const validation = form.validate();
    if (validation.hasErrors) return;
    const values = form.values;
    save.mutate({
      year: Number(values.year),
      abv: values.abv === '' ? null : Number(values.abv),
      barcode: values.barcode.trim() || null,
      price: values.price === '' ? null : Number(values.price),
      drinkUntil: values.drinkUntil || null,
      rating: values.rating === '' ? null : Number(values.rating),
      comment: values.comment.trim() || null,
      tastingNotes: values.tastingNotes.trim() || null,
    });
  };

  return (
    <Modal
      opened={modalOpened}
      onClose={onClose}
      title={vintage ? t('wineDetail.editVintage') : t('wineDetail.addVintage')}
      size='lg'
    >
      <Stack>
        <SimpleGrid cols={{ base: 2, xs: 3 }} spacing='sm'>
          <NumberInput
            label={t('wineForm.year')}
            required
            min={1700}
            max={2200}
            value={form.values.year}
            onChange={(value) => form.setFieldValue('year', typeof value === 'number' ? value : '')}
            error={form.errors.year}
          />
          <NumberInput
            label={t('wineForm.abv')}
            min={0}
            max={100}
            decimalScale={1}
            value={form.values.abv}
            onChange={(value) => form.setFieldValue('abv', typeof value === 'number' ? value : '')}
          />
          <NumberInput
            label={t('wineForm.rating')}
            min={0}
            max={10}
            decimalScale={1}
            value={form.values.rating}
            onChange={(value) => form.setFieldValue('rating', typeof value === 'number' ? value : '')}
          />
        </SimpleGrid>
        <SimpleGrid cols={{ base: 1, xs: 3 }} spacing='sm'>
          <NumberInput
            label={t('wineForm.price')}
            min={0}
            decimalScale={2}
            value={form.values.price}
            onChange={(value) => form.setFieldValue('price', typeof value === 'number' ? value : '')}
          />
          <DateInput
            label={t('wineForm.drinkUntil')}
            valueFormat='YYYY-MM-DD'
            clearable
            value={form.values.drinkUntil}
            onChange={(value) => form.setFieldValue('drinkUntil', value || null)}
          />
          <TextInput label={t('wineForm.barcode')} {...form.getInputProps('barcode')} />
        </SimpleGrid>
        <Textarea label={t('wineForm.comment')} autosize minRows={2} {...form.getInputProps('comment')} />
        <Textarea label={t('wineForm.tastingNotes')} autosize minRows={3} {...form.getInputProps('tastingNotes')} />
        <SimpleGrid cols={2} spacing='xs'>
          <Button variant='default' onClick={onClose} fullWidth>
            {t('common.cancel')}
          </Button>
          <Button loading={save.isPending} onClick={submit} fullWidth>
            {t('common.save')}
          </Button>
        </SimpleGrid>
      </Stack>
    </Modal>
  );
}
