import {
  Alert,
  Autocomplete,
  Button,
  Group,
  NumberInput,
  Progress,
  Select,
  SimpleGrid,
  Stack,
  Stepper,
  TagsInput,
  Text,
  Textarea,
  TextInput,
} from '@mantine/core';
import { DateInput } from '@mantine/dates';
import { useForm } from '@mantine/form';
import {
  SWEETNESS_LEVELS,
  type Sweetness,
  type VintageInput,
  WINE_TYPES,
  type WineInput,
  type WineType,
} from '@stassiewine/contracts';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { get } from '../lib/api';
import { sweetnessLabel, wineTypeLabel } from '../lib/format';
import { useI18n } from '../lib/i18n';
import type { DictionaryItem } from '../lib/types';
import { CountrySelect } from './CountrySelect';

export const EMPTY_WINE_FORM: WineInput = {
  name: '',
  type: 'red',
  sweetness: 'dry',
  volumeMl: 750,
  countryCode: null,
  region: null,
  appellation: null,
  grapes: [],
  foods: [],
  attributes: [],
  sources: [],
  vineyards: [],
  sourceNote: null,
  note: null,
};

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

const EMPTY_VINTAGE_FORM: VintageFormValues = {
  year: '',
  abv: '',
  barcode: '',
  price: '',
  drinkUntil: null,
  rating: '',
  comment: '',
  tastingNotes: '',
};

export interface InitialVintageFormValues {
  year?: number;
  abv?: number;
  barcode?: string;
  price?: number;
  drinkUntil?: string | null;
  rating?: number;
  comment?: string;
  tastingNotes?: string;
}

interface WineFormProps {
  initial?: Partial<WineInput>;
  initialVintage?: InitialVintageFormValues;
  mode: 'create' | 'edit';
  submitting?: boolean;
  onSubmit: (wine: WineInput, vintage: VintageInput | null) => Promise<void> | void;
  onCancel?: () => void;
}

export function WineForm({ initial, initialVintage, mode, submitting, onSubmit, onCancel }: WineFormProps) {
  const { t, locale } = useI18n();
  const [active, setActive] = useState(0);
  const [stepError, setStepError] = useState<string | null>(null);
  const dictionaries = useQuery({
    queryKey: ['dictionaries'],
    queryFn: () => get<{ items: DictionaryItem[] }>('/api/dictionaries').then((result) => result.items),
    staleTime: 60_000,
  });

  const form = useForm<WineInput>({
    initialValues: { ...EMPTY_WINE_FORM, ...initial },
    validate: {
      name: (value) => (value.trim().length > 0 ? null : t('wineForm.nameRequired')),
    },
  });
  const vintageForm = useForm<VintageFormValues>({
    initialValues: {
      ...EMPTY_VINTAGE_FORM,
      year: initialVintage?.year ?? '',
      abv: initialVintage?.abv ?? '',
      barcode: initialVintage?.barcode ?? '',
      price: initialVintage?.price ?? '',
      drinkUntil: initialVintage?.drinkUntil ?? null,
      rating: initialVintage?.rating ?? '',
      comment: initialVintage?.comment ?? '',
      tastingNotes: initialVintage?.tastingNotes ?? '',
    },
  });

  const namesFor = (kind: string) =>
    (dictionaries.data ?? []).filter((item) => item.kind === kind).map((item) => item.name);

  const steps =
    mode === 'create'
      ? [
          { label: t('wineForm.step1') },
          { label: t('wineForm.step2') },
          { label: t('wineForm.step3') },
          { label: t('wineForm.step4') },
        ]
      : [{ label: t('wineForm.step1') }, { label: t('wineForm.step2') }, { label: t('wineForm.step4') }];
  const isLast = active === steps.length - 1;

  const validateCurrent = (): boolean => {
    setStepError(null);
    if (active === 0) {
      if (!form.values.name.trim()) {
        form.setFieldError('name', t('wineForm.nameRequired'));
        setStepError(t('wineForm.nameRequired'));
        return false;
      }
    }
    if (mode === 'create' && active === 2) {
      const v = vintageForm.values;
      const anyVintage =
        v.year !== '' ||
        v.abv !== '' ||
        v.barcode.trim() !== '' ||
        v.price !== '' ||
        v.drinkUntil != null ||
        v.rating !== '' ||
        v.comment.trim() !== '' ||
        v.tastingNotes.trim() !== '';
      if (anyVintage && v.year === '') {
        setStepError(t('wineForm.vintageYearRequired'));
        return false;
      }
    }
    return true;
  };

  const next = () => {
    if (!validateCurrent()) return;
    setActive((value) => Math.min(value + 1, steps.length - 1));
  };

  const submit = async () => {
    if (!validateCurrent()) return;
    const valid = form.validate();
    if (valid.hasErrors) {
      setActive(0);
      return;
    }
    let vintage: VintageInput | null = null;
    if (mode === 'create') {
      const v = vintageForm.values;
      const anyVintage =
        v.year !== '' ||
        v.abv !== '' ||
        v.barcode.trim() !== '' ||
        v.price !== '' ||
        v.drinkUntil != null ||
        v.rating !== '' ||
        v.comment.trim() !== '' ||
        v.tastingNotes.trim() !== '';
      if (anyVintage) {
        if (v.year === '') {
          setStepError(t('wineForm.vintageYearRequired'));
          return;
        }
        vintage = {
          year: Number(v.year),
          abv: v.abv === '' ? null : Number(v.abv),
          barcode: v.barcode.trim() || null,
          price: v.price === '' ? null : Number(v.price),
          drinkUntil: v.drinkUntil || null,
          rating: v.rating === '' ? null : Number(v.rating),
          comment: v.comment.trim() || null,
          tastingNotes: v.tastingNotes.trim() || null,
        };
      }
    }
    const values: WineInput = {
      ...form.values,
      name: form.values.name.trim(),
      volumeMl: form.values.volumeMl ? Number(form.values.volumeMl) : null,
      region: form.values.region?.trim() || null,
      appellation: form.values.appellation?.trim() || null,
      sourceNote: form.values.sourceNote?.trim() || null,
      note: form.values.note?.trim() || null,
    };
    await onSubmit(values, vintage);
  };

  const renderStep = () => {
    const stepKey = mode === 'create' ? active + 1 : active === 0 ? 1 : active === 1 ? 2 : 4;
    if (stepKey === 1) {
      return (
        <Stack>
          <TextInput label={t('wineForm.name')} required withAsterisk {...form.getInputProps('name')} />
          <SimpleGrid cols={{ base: 1, xs: 2 }} spacing='sm'>
            <Select
              label={t('wineForm.type')}
              data={WINE_TYPES.map((type) => ({ value: type, label: wineTypeLabel(type, locale) }))}
              value={form.values.type}
              onChange={(value) => form.setFieldValue('type', (value ?? 'red') as WineType)}
              allowDeselect={false}
            />
            <Select
              label={t('wineForm.sweetness')}
              data={SWEETNESS_LEVELS.map((sweetness) => ({
                value: sweetness,
                label: sweetnessLabel(sweetness, locale),
              }))}
              value={form.values.sweetness}
              onChange={(value) => form.setFieldValue('sweetness', (value ?? 'dry') as Sweetness)}
              allowDeselect={false}
            />
          </SimpleGrid>
          <NumberInput
            label={t('wineForm.volumeMl')}
            min={50}
            max={100000}
            step={50}
            value={form.values.volumeMl ?? ''}
            onChange={(value) => form.setFieldValue('volumeMl', typeof value === 'number' ? value : null)}
          />
        </Stack>
      );
    }
    if (stepKey === 2) {
      return (
        <Stack>
          <CountrySelect
            label={t('wineForm.country')}
            value={form.values.countryCode}
            onChange={(value) => form.setFieldValue('countryCode', value)}
          />
          <Autocomplete
            label={t('wineForm.region')}
            data={namesFor('region')}
            {...form.getInputProps('region', { type: 'input' })}
            value={form.values.region ?? ''}
          />
          <Autocomplete
            label={t('wineForm.appellation')}
            data={namesFor('appellation')}
            value={form.values.appellation ?? ''}
            onChange={(value) => form.setFieldValue('appellation', value || null)}
          />
          <TagsInput
            label={t('wineForm.grapes')}
            description={t('wineForm.tagsHint')}
            data={namesFor('grape')}
            {...form.getInputProps('grapes')}
          />
          <TagsInput
            label={t('wineForm.vineyards')}
            description={t('wineForm.tagsHint')}
            data={namesFor('vineyard')}
            {...form.getInputProps('vineyards')}
          />
          <TagsInput
            label={t('wineForm.foods')}
            description={t('wineForm.tagsHint')}
            data={namesFor('food')}
            {...form.getInputProps('foods')}
          />
        </Stack>
      );
    }
    if (stepKey === 3) {
      const v = vintageForm.values;
      return (
        <Stack>
          <Text c='dimmed' size='sm'>
            {t('wineForm.vintageSection')}
          </Text>
          <SimpleGrid cols={{ base: 2, sm: 3 }} spacing='sm'>
            <NumberInput
              label={t('wineForm.year')}
              min={1700}
              max={2200}
              value={v.year}
              onChange={(value) => vintageForm.setFieldValue('year', typeof value === 'number' ? value : '')}
            />
            <NumberInput
              label={t('wineForm.abv')}
              min={0}
              max={100}
              decimalScale={1}
              value={v.abv}
              onChange={(value) => vintageForm.setFieldValue('abv', typeof value === 'number' ? value : '')}
            />
            <NumberInput
              label={t('wineForm.rating')}
              min={0}
              max={10}
              decimalScale={1}
              value={v.rating}
              onChange={(value) => vintageForm.setFieldValue('rating', typeof value === 'number' ? value : '')}
            />
          </SimpleGrid>
          <SimpleGrid cols={{ base: 1, sm: 3 }} spacing='sm'>
            <NumberInput
              label={t('wineForm.price')}
              min={0}
              decimalScale={2}
              value={v.price}
              onChange={(value) => vintageForm.setFieldValue('price', typeof value === 'number' ? value : '')}
            />
            <DateInput
              label={t('wineForm.drinkUntil')}
              valueFormat='YYYY-MM-DD'
              clearable
              value={v.drinkUntil}
              onChange={(value) => vintageForm.setFieldValue('drinkUntil', value || null)}
            />
            <TextInput label={t('wineForm.barcode')} {...vintageForm.getInputProps('barcode')} />
          </SimpleGrid>
          <Textarea label={t('wineForm.comment')} autosize minRows={2} {...vintageForm.getInputProps('comment')} />
          <Textarea
            label={t('wineForm.tastingNotes')}
            autosize
            minRows={2}
            {...vintageForm.getInputProps('tastingNotes')}
          />
        </Stack>
      );
    }
    return (
      <Stack>
        <TagsInput
          label={t('wineForm.attributes')}
          description={t('wineForm.tagsHint')}
          data={namesFor('attribute')}
          {...form.getInputProps('attributes')}
        />
        <TagsInput
          label={t('wineForm.sources')}
          description={t('wineForm.tagsHint')}
          data={namesFor('source')}
          {...form.getInputProps('sources')}
        />
        <Textarea label={t('wineForm.sourceNote')} autosize minRows={2} {...form.getInputProps('sourceNote')} />
        <Textarea label={t('wineForm.note')} autosize minRows={3} {...form.getInputProps('note')} />
        <Alert variant='light' color='gray'>
          {t('wineForm.photosHint')}
        </Alert>
      </Stack>
    );
  };

  return (
    <Stack gap='lg'>
      <Stack gap='xs' hiddenFrom='sm'>
        <Group justify='space-between' align='center'>
          <Text size='xs' c='dimmed'>
            {active + 1} / {steps.length}
          </Text>
          <Text size='sm' fw={600}>
            {steps[active].label}
          </Text>
        </Group>
        <Progress value={((active + 1) / steps.length) * 100} size='sm' radius='xl' />
      </Stack>
      <Stepper visibleFrom='sm' active={active} onStepClick={setActive} size='sm' allowNextStepsSelect>
        {steps.map((step) => (
          <Stepper.Step key={step.label} label={step.label} />
        ))}
      </Stepper>
      {stepError && <Alert color='red'>{stepError}</Alert>}
      {renderStep()}
      <Group justify='space-between' mt='xs' gap='xs' wrap='nowrap'>
        <Group gap='xs' style={{ flexShrink: 0 }}>
          {active > 0 ? (
            <Button variant='default' onClick={() => setActive((value) => Math.max(value - 1, 0))}>
              {t('wineForm.back')}
            </Button>
          ) : (
            onCancel && (
              <Button variant='subtle' px='xs' onClick={onCancel}>
                {t('common.cancel')}
              </Button>
            )
          )}
        </Group>
        {!isLast ? (
          <Button onClick={next} style={{ flex: '0 1 220px' }}>
            {t('wineForm.next')}
          </Button>
        ) : (
          <Button onClick={() => void submit()} loading={submitting} style={{ flex: '1 1 auto' }}>
            {mode === 'create' ? t('wineForm.create') : t('wineForm.save')}
          </Button>
        )}
      </Group>
    </Stack>
  );
}
