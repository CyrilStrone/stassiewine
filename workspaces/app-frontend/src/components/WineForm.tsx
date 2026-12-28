import {
  type PhotoKind,
  SWEETNESS_LEVELS,
  type Sweetness,
  type VintageInput,
  WINE_PHOTO_KINDS,
  WINE_TYPES,
  type WineInput,
  type WineType,
} from '@stassiewine/contracts';
import { useQuery } from '@tanstack/react-query';
import {
  ActionIcon,
  Alert,
  AspectRatio,
  Autocomplete,
  Button,
  Group,
  Image,
  Progress,
  SimpleGrid,
  Stack,
  Stepper,
  TagsInput,
  Text,
  Textarea,
  TextInput,
} from '@ui/core';
import { DateInput } from '@ui/dates';
import { useForm } from '@ui/form';
import { useEffect, useState } from 'react';
import { get } from '../lib/api';
import { sweetnessLabel, wineTypeLabel } from '../lib/format';
import { useI18n } from '../lib/i18n';
import type { DictionaryItem } from '../lib/types';
import { AdaptiveSelect } from './AdaptiveSelect';
import { AddPhotosModal } from './AddPhotosModal';
import { CountrySelect } from './CountrySelect';
import { NumberField } from './NumberField';
import { PhotoKindSelect } from './PhotoKindSelect';
import { ImagePlus, Trash2 } from './ui/icon';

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
  vineyards: [],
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
  bottleCount: number | '';
  purchaseSources: string[];
  purchaseNote: string;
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
  bottleCount: '',
  purchaseSources: [],
  purchaseNote: '',
};

export interface PhotoUpload {
  file: File;
  kind: PhotoKind;
}

export interface WineFormExtras {
  photos: PhotoUpload[];
  bottleCount: number;
  purchasePrice: number | null;
  purchaseSources: string[];
  purchaseNote: string | null;
}

export interface InitialVintageFormValues {
  year?: number;
  abv?: number;
  barcode?: string;
  price?: number;
  drinkUntil?: string | null;
  rating?: number;
  comment?: string;
  tastingNotes?: string;
  purchaseSources?: string[];
  purchaseNote?: string;
}

interface WineFormProps {
  initial?: Partial<WineInput>;
  initialVintage?: InitialVintageFormValues;
  initialPhotos?: File[];
  mode: 'create' | 'edit';
  submitting?: boolean;
  onSubmit: (wine: WineInput, vintage: VintageInput | null, extras: WineFormExtras) => Promise<void> | void;
  onCancel?: () => void;
}

export function WineForm({
  initial,
  initialVintage,
  initialPhotos,
  mode,
  submitting,
  onSubmit,
  onCancel,
}: WineFormProps) {
  const { t, locale } = useI18n();
  const [active, setActive] = useState(0);
  const [stepError, setStepError] = useState<string | null>(null);
  const [photoFiles, setPhotoFiles] = useState<PhotoUpload[]>(() =>
    (initialPhotos ?? []).map((file) => ({ file, kind: 'face' as PhotoKind })),
  );
  const [photoPreviews, setPhotoPreviews] = useState<string[]>([]);
  const [photosModalOpened, setPhotosModalOpened] = useState(false);

  useEffect(() => {
    const urls = photoFiles.map((item) => URL.createObjectURL(item.file));
    setPhotoPreviews(urls);
    return () => {
      for (const url of urls) URL.revokeObjectURL(url);
    };
  }, [photoFiles]);
  const dictionaries = useQuery({
    queryKey: ['dictionaries'],
    queryFn: () => get<{ items: DictionaryItem[] }>('/api/dictionaries').then((result) => result.items),
    staleTime: 60_000,
  });

  const form = useForm<WineInput>({
    mode: 'controlled',
    initialValues: { ...EMPTY_WINE_FORM, ...initial },
    validate: {
      name: (value) => (value.trim().length > 0 ? null : t('wineForm.nameRequired')),
    },
  });
  const vintageForm = useForm<VintageFormValues>({
    mode: 'controlled',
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
      bottleCount: initialVintage?.year ? 1 : '',
      purchaseSources: initialVintage?.purchaseSources ?? [],
      purchaseNote: initialVintage?.purchaseNote ?? '',
    },
  });

  const namesFor = (kind: string) => {
    const names = (dictionaries.data ?? []).filter((item) => item.kind === kind).map((item) => item.name);
    return [...new Set(names)];
  };

  const steps =
    mode === 'create'
      ? [
          { label: t('wineForm.step1') },
          { label: t('wineForm.step2') },
          { label: t('wineForm.step3') },
          { label: t('wineForm.step4') },
        ]
      : [{ label: t('wineForm.step1') }, { label: t('wineForm.step2') }, { label: t('wineForm.step4Edit') }];
  const isLast = active === steps.length - 1;

  const hasVintageData = (v: VintageFormValues) =>
    v.year !== '' ||
    v.bottleCount !== '' ||
    v.abv !== '' ||
    v.barcode.trim() !== '' ||
    v.price !== '' ||
    v.drinkUntil != null ||
    v.rating !== '' ||
    v.comment.trim() !== '' ||
    v.tastingNotes.trim() !== '' ||
    v.purchaseSources.length > 0 ||
    v.purchaseNote.trim() !== '';

  const validateVintage = (): boolean => {
    const v = vintageForm.values;
    if (hasVintageData(v) && v.year === '') {
      setStepError(t('wineForm.vintageYearRequired'));
      return false;
    }
    const hasPurchaseDetails = v.price !== '' || v.purchaseSources.length > 0 || v.purchaseNote.trim() !== '';
    if (hasPurchaseDetails && (v.bottleCount === '' || Number(v.bottleCount) <= 0)) {
      setStepError(t('wineForm.priceRequiresBottles'));
      return false;
    }
    return true;
  };

  const validateCurrent = (): boolean => {
    setStepError(null);
    if (active === 0) {
      if (!form.values.name.trim()) {
        form.setFieldError('name', t('wineForm.nameRequired'));
        setStepError(t('wineForm.nameRequired'));
        return false;
      }
    }
    if (mode === 'create' && active === 2 && !validateVintage()) {
      return false;
    }
    return true;
  };

  const next = () => {
    if (!validateCurrent()) return;
    setActive((value) => Math.min(value + 1, steps.length - 1));
  };

  const submit = async () => {
    if (!validateCurrent()) return;
    const valid = await form.validate();
    if (valid.hasErrors) {
      setActive(0);
      return;
    }
    let vintage: VintageInput | null = null;
    let bottleCount = 0;
    let purchasePrice: number | null = null;
    let purchaseSources: string[] = [];
    let purchaseNote: string | null = null;
    if (mode === 'create') {
      const v = vintageForm.values;
      if (hasVintageData(v)) {
        if (!validateVintage()) return;
        vintage = {
          year: Number(v.year),
          abv: v.abv === '' ? null : Number(v.abv),
          barcode: v.barcode.trim() || null,
          price: null,
          drinkUntil: v.drinkUntil || null,
          rating: v.rating === '' ? null : Number(v.rating),
          comment: v.comment.trim() || null,
          tastingNotes: v.tastingNotes.trim() || null,
        };
        bottleCount = v.bottleCount === '' ? 0 : Math.min(500, Math.max(0, Math.floor(Number(v.bottleCount))));
        purchasePrice = v.price === '' ? null : Number(v.price);
        purchaseSources = v.purchaseSources;
        purchaseNote = v.purchaseNote.trim() || null;
      }
    }
    const values: WineInput = {
      ...form.values,
      name: form.values.name.trim(),
      volumeMl: form.values.volumeMl ? Number(form.values.volumeMl) : null,
      region: form.values.region?.trim() || null,
      appellation: form.values.appellation?.trim() || null,
      note: form.values.note?.trim() || null,
    };
    await onSubmit(values, vintage, {
      photos: photoFiles,
      bottleCount,
      purchasePrice,
      purchaseSources,
      purchaseNote,
    });
  };

  const renderStep = () => {
    const stepKey = mode === 'create' ? active + 1 : active === 0 ? 1 : active === 1 ? 2 : 4;
    if (stepKey === 1) {
      return (
        <Stack>
          <TextInput label={t('wineForm.name')} required withAsterisk {...form.getInputProps('name')} />
          <SimpleGrid cols={{ base: 1, xs: 2 }} spacing='sm'>
            <AdaptiveSelect
              label={t('wineForm.type')}
              data={WINE_TYPES.map((type) => ({ value: type, label: wineTypeLabel(type, locale) }))}
              value={form.values.type}
              onChange={(value) => form.setFieldValue('type', (value ?? 'red') as WineType)}
              allowDeselect={false}
            />
            <AdaptiveSelect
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
          <NumberField
            label={t('wineForm.volumeMl')}
            min={50}
            max={100000}
            step={50}
            allowDecimal={false}
            value={form.values.volumeMl ?? ''}
            onChange={(value) => form.setFieldValue('volumeMl', value)}
          />
          <TagsInput
            label={t('wineForm.attributes')}
            description={t('wineForm.tagsHint')}
            data={namesFor('attribute')}
            nothingFoundMessage={t('common.nothingFound')}
            allSelectedMessage={t('common.allSelected')}
            {...form.getInputProps('attributes')}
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
            nothingFoundMessage={t('common.nothingFound')}
            {...form.getInputProps('region', { type: 'input' })}
            value={form.values.region ?? ''}
          />
          <Autocomplete
            label={t('wineForm.appellation')}
            data={namesFor('appellation')}
            nothingFoundMessage={t('common.nothingFound')}
            value={form.values.appellation ?? ''}
            onChange={(value) => form.setFieldValue('appellation', value || null)}
          />
          <TagsInput
            label={t('wineForm.grapes')}
            description={t('wineForm.tagsHint')}
            data={namesFor('grape')}
            nothingFoundMessage={t('common.nothingFound')}
            allSelectedMessage={t('common.allSelected')}
            {...form.getInputProps('grapes')}
          />
          <TagsInput
            label={t('wineForm.vineyards')}
            description={t('wineForm.tagsHint')}
            data={namesFor('vineyard')}
            nothingFoundMessage={t('common.nothingFound')}
            allSelectedMessage={t('common.allSelected')}
            {...form.getInputProps('vineyards')}
          />
          <TagsInput
            label={t('wineForm.foods')}
            description={t('wineForm.tagsHint')}
            data={namesFor('food')}
            nothingFoundMessage={t('common.nothingFound')}
            allSelectedMessage={t('common.allSelected')}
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
            <NumberField
              label={t('wineForm.year')}
              min={1700}
              max={2200}
              allowDecimal={false}
              value={v.year}
              onChange={(value) => vintageForm.setFieldValue('year', value ?? '')}
            />
            <NumberField
              label={t('wineForm.abv')}
              min={0}
              max={100}
              decimalScale={1}
              value={v.abv}
              onChange={(value) => vintageForm.setFieldValue('abv', value ?? '')}
            />
            <NumberField
              label={t('wineForm.rating')}
              min={0}
              max={10}
              decimalScale={1}
              value={v.rating}
              onChange={(value) => vintageForm.setFieldValue('rating', value ?? '')}
            />
          </SimpleGrid>
          <SimpleGrid cols={{ base: 1, sm: 2 }} spacing='sm'>
            <NumberField
              label={t('wineForm.bottlesCount')}
              description={t('wineForm.bottlesHint')}
              min={0}
              max={500}
              allowDecimal={false}
              value={v.bottleCount}
              onChange={(value) => vintageForm.setFieldValue('bottleCount', value ?? '')}
            />
            <NumberField
              label={t('wineForm.price')}
              description={t('wineForm.priceHint')}
              min={0}
              decimalScale={2}
              value={v.price}
              onChange={(value) => vintageForm.setFieldValue('price', value ?? '')}
            />
          </SimpleGrid>
          <TagsInput
            label={t('bottleDialog.source')}
            description={t('wineForm.tagsHint')}
            data={namesFor('source')}
            nothingFoundMessage={t('common.nothingFound')}
            allSelectedMessage={t('common.allSelected')}
            {...vintageForm.getInputProps('purchaseSources')}
          />
          <Textarea
            label={t('bottleDialog.sourceNote')}
            autosize
            minRows={2}
            {...vintageForm.getInputProps('purchaseNote')}
          />
          <SimpleGrid cols={{ base: 1, sm: 2 }} spacing='sm'>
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
        <Textarea label={t('wineForm.note')} autosize minRows={3} {...form.getInputProps('note')} />
        {mode === 'create' && (
          <Stack gap='xs'>
            <Group justify='space-between' align='flex-end' wrap='wrap' gap='sm'>
              <Stack gap={2}>
                <Text fw={600} size='sm'>
                  {t('wineForm.photos')}
                </Text>
                <Text size='xs' c='dimmed'>
                  {t('wineForm.photosHint')}
                </Text>
              </Stack>
              <Button variant='light' leftSection={<ImagePlus size={16} />} onClick={() => setPhotosModalOpened(true)}>
                {t('wineDetail.addPhotos')}
              </Button>
            </Group>
            {photoFiles.length > 0 && (
              <SimpleGrid
                cols={{
                  base: photoFiles.length === 1 ? 1 : 2,
                  sm: photoFiles.length === 1 ? 1 : photoFiles.length === 2 ? 2 : 4,
                }}
                spacing='xs'
              >
                {photoFiles.map((item, index) => (
                  <div
                    key={`${item.file.name}-${item.file.size}-${index}`}
                    className='relative rounded-xl border border-[var(--border)] bg-[var(--surface)] p-2'
                  >
                    <AspectRatio ratio={photoFiles.length === 1 ? 16 / 10 : 1}>
                      <Image src={photoPreviews[index]} alt={item.file.name} className='wine-photo' />
                    </AspectRatio>
                    <ActionIcon
                      size='sm'
                      color='red'
                      variant='light'
                      pos='absolute'
                      top={10}
                      right={10}
                      style={{ zIndex: 2 }}
                      onClick={() => setPhotoFiles((current) => current.filter((_, i) => i !== index))}
                      aria-label={t('common.delete')}
                    >
                      <Trash2 size={12} />
                    </ActionIcon>
                    <Stack gap='xs' mt='xs'>
                      <Text size='xs' c='dimmed' lineClamp={1}>
                        {item.file.name}
                      </Text>
                      <PhotoKindSelect
                        kinds={WINE_PHOTO_KINDS}
                        value={item.kind}
                        onChange={(nextKind) =>
                          setPhotoFiles((current) =>
                            current.map((photo, i) => (i === index ? { ...photo, kind: nextKind } : photo)),
                          )
                        }
                        ariaLabel={t('wineDetail.photoKind')}
                      />
                    </Stack>
                  </div>
                ))}
              </SimpleGrid>
            )}
          </Stack>
        )}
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
      <Stepper visibleFrom='sm' active={active} size='sm'>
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
          <Button
            onClick={() => void submit()}
            loading={submitting}
            disabled={mode === 'edit' && !form.isDirty()}
            style={{ flex: '1 1 auto' }}
          >
            {mode === 'create' ? t('wineForm.create') : t('wineForm.save')}
          </Button>
        )}
      </Group>
      {mode === 'create' && (
        <AddPhotosModal
          opened={photosModalOpened}
          kinds={WINE_PHOTO_KINDS}
          onClose={() => setPhotosModalOpened(false)}
          onAdd={(photos) => {
            setPhotoFiles((current) => [...current, ...photos].slice(0, 20));
          }}
        />
      )}
    </Stack>
  );
}
