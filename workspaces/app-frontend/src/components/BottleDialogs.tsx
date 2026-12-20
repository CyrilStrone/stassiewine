import {
  Alert,
  Button,
  Group,
  Modal,
  SegmentedControl,
  SimpleGrid,
  Stack,
  TagsInput,
  Text,
  Textarea,
} from '@mantine/core';
import { DateInput } from '@mantine/dates';
import { useForm } from '@mantine/form';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { get, patch, post } from '../lib/api';
import { formatDate } from '../lib/format';
import { useI18n } from '../lib/i18n';
import type { DictionaryItem, ShelfListItem, WineDetail, WineListItem } from '../lib/types';
import { showError, showSuccess } from '../lib/ui';
import { AdaptiveSelect } from './AdaptiveSelect';
import { NumberField } from './NumberField';

function useSourceDictionary(enabled: boolean): string[] {
  const dictionaries = useQuery({
    queryKey: ['dictionaries'],
    queryFn: () => get<{ items: DictionaryItem[] }>('/api/dictionaries').then((result) => result.items),
    enabled,
    staleTime: 60_000,
  });
  const names = (dictionaries.data ?? []).filter((item) => item.kind === 'source').map((item) => item.name);
  return [...new Map(names.map((name) => [name.toLocaleLowerCase(), name])).values()];
}

interface AddProps {
  opened: boolean;
  wine: WineDetail;
  shelves: ShelfListItem[];
  initialVintageId?: string | null;
  onClose: () => void;
  onDone: () => void;
}

export function AddBottleModal({ opened: modalOpened, wine, shelves, initialVintageId, onClose, onDone }: AddProps) {
  const { t } = useI18n();
  const sourceOptions = useSourceDictionary(modalOpened);
  const [mode, setMode] = useState<'single' | 'bulk'>('single');
  const [formError, setFormError] = useState<string | null>(null);
  const singleForm = useForm({
    mode: 'controlled',
    initialValues: {
      vintageId: '',
      shelfId: null as string | null,
      row: '' as number | '',
      col: '' as number | '',
      purchasePrice: '' as number | '',
      sources: [] as string[],
      sourceNote: '',
    },
  });
  const bulkForm = useForm({
    mode: 'controlled',
    initialValues: {
      vintageId: '',
      count: 1 as number | '',
      shelfId: null as string | null,
      purchasePrice: '' as number | '',
      sources: [] as string[],
      sourceNote: '',
    },
  });

  useEffect(() => {
    if (!modalOpened) return;
    const vintageId = initialVintageId ?? wine.vintages[0]?.id ?? '';
    setMode('single');
    setFormError(null);
    singleForm.setValues({
      vintageId,
      shelfId: null,
      row: '',
      col: '',
      purchasePrice: '',
      sources: [],
      sourceNote: '',
    });
    bulkForm.setValues({
      vintageId,
      count: 1,
      shelfId: null,
      purchasePrice: '',
      sources: [],
      sourceNote: '',
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modalOpened, initialVintageId, wine.id]);

  const vintageOptions = wine.vintages.map((vintage) => ({ value: vintage.id, label: String(vintage.year) }));
  const shelfOptions = shelves.map((shelf) => ({
    value: shelf.id,
    label: shelf.rows > 0 && shelf.cols > 0 ? `${shelf.name} (${shelf.rows}×${shelf.cols})` : shelf.name,
  }));

  const selectedSingleShelf = shelves.find((shelf) => shelf.id === singleForm.values.shelfId);
  const singleHasGrid = Boolean(selectedSingleShelf && selectedSingleShelf.rows > 0 && selectedSingleShelf.cols > 0);

  const saveSingle = useMutation({
    mutationFn: (payload: Record<string, unknown>) => post('/api/bottles', payload),
    onSuccess: () => {
      showSuccess(t('wineDetail.bottleAdded'));
      onDone();
      onClose();
    },
    onError: (error) => showError(error, t('errors.generic')),
  });
  const saveBulk = useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      post<{ result: { created: number; requested: number } }>('/api/bottles/bulk', payload),
    onSuccess: (result) => {
      showSuccess(t('wineDetail.bottlesAdded', { count: result.result.created, requested: result.result.requested }));
      onDone();
      onClose();
    },
    onError: (error) => showError(error, t('errors.generic')),
  });

  const submit = () => {
    setFormError(null);
    if (mode === 'single') {
      const values = singleForm.values;
      if (!values.vintageId) return;
      const rowEmpty = values.row === '' || values.row == null;
      const colEmpty = values.col === '' || values.col == null;
      if (singleHasGrid && rowEmpty !== colEmpty) {
        setFormError(t('bottleDialog.rowColRequired'));
        return;
      }
      saveSingle.mutate({
        vintageId: values.vintageId,
        shelfId: values.shelfId,
        rowIndex: singleHasGrid && !rowEmpty ? Number(values.row) - 1 : null,
        colIndex: singleHasGrid && !colEmpty ? Number(values.col) - 1 : null,
        purchasePrice: values.purchasePrice === '' ? null : Number(values.purchasePrice),
        drinkUntil: null,
        sources: values.sources,
        sourceNote: values.sourceNote.trim() || null,
      });
    } else {
      const values = bulkForm.values;
      if (!values.vintageId || !values.count) return;
      saveBulk.mutate({
        vintageId: values.vintageId,
        count: Number(values.count),
        shelfId: values.shelfId,
        purchasePrice: values.purchasePrice === '' ? null : Number(values.purchasePrice),
        drinkUntil: null,
        sources: values.sources,
        sourceNote: values.sourceNote.trim() || null,
      });
    }
  };

  const noVintages = wine.vintages.length === 0;
  const activeVintageId = mode === 'single' ? singleForm.values.vintageId : bulkForm.values.vintageId;
  const activeVintage = wine.vintages.find((vintage) => vintage.id === activeVintageId);

  return (
    <Modal
      opened={modalOpened}
      onClose={onClose}
      title={mode === 'single' ? t('wineDetail.addBottle') : t('wineDetail.addBottles')}
      size='lg'
    >
      <Stack>
        <Stack gap={2}>
          <Text fw={600}>{wine.name}</Text>
          {activeVintage && (
            <Text size='sm' c='dimmed'>
              {t('bottleDialog.willAddTo', { year: activeVintage.year })}
            </Text>
          )}
        </Stack>
        {noVintages ? (
          <Alert color='orange'>{t('wineDetail.noVintagesToAdd')}</Alert>
        ) : (
          <>
            <SegmentedControl
              value={mode}
              onChange={(value) => setMode(value as 'single' | 'bulk')}
              data={[
                { value: 'single', label: t('bottleDialog.modeSingle') },
                { value: 'bulk', label: t('bottleDialog.modeBulk') },
              ]}
            />
            {formError && <Alert color='red'>{formError}</Alert>}
            {mode === 'single' ? (
              <Stack gap='sm'>
                <SimpleGrid cols={{ base: 1, xs: 2 }} spacing='sm'>
                  <AdaptiveSelect
                    label={t('wineDetail.chooseVintage')}
                    data={vintageOptions}
                    allowDeselect={false}
                    value={singleForm.values.vintageId}
                    onChange={(value) => singleForm.setFieldValue('vintageId', value ?? '')}
                  />
                  <NumberField
                    label={t('wineDetail.purchasePrice')}
                    min={0}
                    decimalScale={2}
                    value={singleForm.values.purchasePrice}
                    onChange={(value) => singleForm.setFieldValue('purchasePrice', value ?? '')}
                  />
                </SimpleGrid>
                <AdaptiveSelect
                  label={t('wineDetail.selectShelf')}
                  data={shelfOptions}
                  clearable
                  placeholder={t('wineDetail.noShelf')}
                  value={singleForm.values.shelfId}
                  onChange={(value) => {
                    singleForm.setFieldValue('shelfId', value || null);
                    singleForm.setFieldValue('row', '');
                    singleForm.setFieldValue('col', '');
                  }}
                />
                {singleHasGrid && selectedSingleShelf && (
                  <SimpleGrid cols={{ base: 1, xs: 2 }} spacing='sm'>
                    <NumberField
                      label={`${t('shelves.row')} (1–${selectedSingleShelf.rows})`}
                      min={1}
                      max={selectedSingleShelf.rows}
                      allowDecimal={false}
                      value={singleForm.values.row}
                      onChange={(value) => singleForm.setFieldValue('row', value ?? '')}
                    />
                    <NumberField
                      label={`${t('shelves.col')} (1–${selectedSingleShelf.cols})`}
                      min={1}
                      max={selectedSingleShelf.cols}
                      allowDecimal={false}
                      value={singleForm.values.col}
                      onChange={(value) => singleForm.setFieldValue('col', value ?? '')}
                    />
                  </SimpleGrid>
                )}
                <TagsInput
                  label={t('bottleDialog.source')}
                  description={t('wineForm.tagsHint')}
                  data={sourceOptions}
                  {...singleForm.getInputProps('sources')}
                />
                <Textarea
                  label={t('bottleDialog.sourceNote')}
                  autosize
                  minRows={2}
                  {...singleForm.getInputProps('sourceNote')}
                />
                <Text size='xs' c='dimmed'>
                  {t('wineDetail.addBottleHint')}
                </Text>
              </Stack>
            ) : (
              <Stack gap='sm'>
                <SimpleGrid cols={{ base: 1, xs: 2 }} spacing='sm'>
                  <AdaptiveSelect
                    label={t('wineDetail.chooseVintage')}
                    data={vintageOptions}
                    allowDeselect={false}
                    value={bulkForm.values.vintageId}
                    onChange={(value) => bulkForm.setFieldValue('vintageId', value ?? '')}
                  />
                  <NumberField
                    label={t('wineDetail.count')}
                    min={1}
                    max={500}
                    allowDecimal={false}
                    value={bulkForm.values.count}
                    onChange={(value) => bulkForm.setFieldValue('count', value ?? '')}
                  />
                </SimpleGrid>
                <NumberField
                  label={t('wineDetail.purchasePrice')}
                  min={0}
                  decimalScale={2}
                  value={bulkForm.values.purchasePrice}
                  onChange={(value) => bulkForm.setFieldValue('purchasePrice', value ?? '')}
                />
                <AdaptiveSelect
                  label={t('wineDetail.selectShelf')}
                  data={shelfOptions}
                  clearable
                  placeholder={t('wineDetail.noShelf')}
                  value={bulkForm.values.shelfId}
                  onChange={(value) => bulkForm.setFieldValue('shelfId', value || null)}
                />
                <TagsInput
                  label={t('bottleDialog.source')}
                  description={t('wineForm.tagsHint')}
                  data={sourceOptions}
                  {...bulkForm.getInputProps('sources')}
                />
                <Textarea
                  label={t('bottleDialog.sourceNote')}
                  autosize
                  minRows={2}
                  {...bulkForm.getInputProps('sourceNote')}
                />
                <Text size='xs' c='dimmed'>
                  {t('bottleDialog.bulkHint')}
                </Text>
              </Stack>
            )}
            <Group justify='flex-end'>
              <Button variant='default' onClick={onClose}>
                {t('common.cancel')}
              </Button>
              <Button
                loading={saveSingle.isPending || saveBulk.isPending}
                disabled={mode === 'single' ? !singleForm.values.vintageId : !bulkForm.values.vintageId}
                onClick={submit}
              >
                {t('common.add')}
              </Button>
            </Group>
          </>
        )}
      </Stack>
    </Modal>
  );
}

interface MoveTarget {
  id: string;
  wineName?: string;
  year?: number;
  shelfId?: string | null;
  rowIndex: number | null;
  colIndex: number | null;
}

interface MoveProps {
  opened: boolean;
  bottle: MoveTarget | null;
  shelves: ShelfListItem[];
  onClose: () => void;
  onDone: () => void;
}

export function MoveBottleModal({ opened: modalOpened, bottle, shelves, onClose, onDone }: MoveProps) {
  const { t } = useI18n();
  const [formError, setFormError] = useState<string | null>(null);
  const form = useForm({
    mode: 'controlled',
    initialValues: { shelfId: null as string | null, row: '' as number | '', col: '' as number | '' },
  });

  useEffect(() => {
    if (!modalOpened || !bottle) return;
    setFormError(null);
    form.setValues({
      shelfId: bottle.shelfId ?? null,
      row: bottle.rowIndex != null ? bottle.rowIndex + 1 : '',
      col: bottle.colIndex != null ? bottle.colIndex + 1 : '',
    });
    form.resetDirty();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modalOpened, bottle?.id]);

  const selectedShelf = shelves.find((shelf) => shelf.id === form.values.shelfId);
  const hasGrid = Boolean(selectedShelf && selectedShelf.rows > 0 && selectedShelf.cols > 0);
  const move = useMutation({
    mutationFn: (payload: { shelfId: string | null; rowIndex: number | null; colIndex: number | null }) =>
      patch(`/api/bottles/${bottle?.id}/location`, payload),
    onSuccess: () => {
      showSuccess(t('bottleDialog.moveSuccess'));
      onDone();
      onClose();
    },
    onError: (error) => showError(error, t('errors.generic')),
  });

  const submit = () => {
    if (!bottle) return;
    setFormError(null);
    const rowEmpty = form.values.row === '' || form.values.row == null;
    const colEmpty = form.values.col === '' || form.values.col == null;
    if (hasGrid && rowEmpty !== colEmpty) {
      setFormError(t('bottleDialog.rowColRequired'));
      return;
    }
    move.mutate({
      shelfId: form.values.shelfId,
      rowIndex: hasGrid && !rowEmpty ? Number(form.values.row) - 1 : null,
      colIndex: hasGrid && !colEmpty ? Number(form.values.col) - 1 : null,
    });
  };

  return (
    <Modal opened={modalOpened} onClose={onClose} title={t('shelves.moveBottleTitle')} size='lg'>
      <Stack>
        {bottle?.wineName && (
          <Text fw={600}>
            {bottle.wineName}
            {bottle.year != null ? ` · ${bottle.year}` : ''}
          </Text>
        )}
        {formError && <Alert color='red'>{formError}</Alert>}
        <AdaptiveSelect
          label={t('shelves.selectShelf')}
          data={shelves.map((shelf) => ({
            value: shelf.id,
            label: shelf.rows > 0 && shelf.cols > 0 ? `${shelf.name} (${shelf.rows}×${shelf.cols})` : shelf.name,
          }))}
          clearable
          placeholder={t('wineDetail.noShelf')}
          value={form.values.shelfId}
          onChange={(value) => {
            form.setFieldValue('shelfId', value || null);
            form.setFieldValue('row', '');
            form.setFieldValue('col', '');
          }}
        />
        {hasGrid && selectedShelf && (
          <>
            <Text size='sm' c='dimmed'>
              {t('bottleDialog.cellOptional')}
            </Text>
            <Group grow align='flex-start'>
              <NumberField
                label={`${t('shelves.row')} (1–${selectedShelf.rows})`}
                min={1}
                max={selectedShelf.rows}
                allowDecimal={false}
                value={form.values.row}
                onChange={(value) => form.setFieldValue('row', value ?? '')}
              />
              <NumberField
                label={`${t('shelves.col')} (1–${selectedShelf.cols})`}
                min={1}
                max={selectedShelf.cols}
                allowDecimal={false}
                value={form.values.col}
                onChange={(value) => form.setFieldValue('col', value ?? '')}
              />
            </Group>
          </>
        )}
        <Group justify='flex-end'>
          <Button variant='default' onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button loading={move.isPending} disabled={!form.isDirty()} onClick={submit}>
            {t('common.save')}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}

export interface EditableBottle {
  id: string;
  wineName?: string;
  year?: number;
  purchasePrice: number | null;
  drinkUntil: string | null;
  effectiveDrinkUntil?: string | null;
  status?: 'closed' | 'opened' | 'consumed' | 'deleted';
  openedDrinkBy?: string | null;
  sources?: string[];
  sourceNote?: string | null;
}

interface EditProps {
  opened: boolean;
  bottle: EditableBottle | null;
  onClose: () => void;
  onDone: () => void;
}

export function EditBottleModal({ opened: modalOpened, bottle, onClose, onDone }: EditProps) {
  const { t, locale } = useI18n();
  const sourceOptions = useSourceDictionary(modalOpened);
  const form = useForm({
    mode: 'controlled',
    initialValues: {
      purchasePrice: '' as number | '',
      deadline: null as string | null,
      sources: [] as string[],
      sourceNote: '',
    },
  });

  useEffect(() => {
    if (!modalOpened || !bottle) return;
    form.setValues({
      purchasePrice: bottle.purchasePrice ?? '',
      deadline:
        bottle.status === 'opened'
          ? (bottle.openedDrinkBy ?? bottle.effectiveDrinkUntil ?? null)
          : (bottle.drinkUntil ?? bottle.effectiveDrinkUntil ?? null),
      sources: bottle.sources ?? [],
      sourceNote: bottle.sourceNote ?? '',
    });
    form.resetDirty();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modalOpened, bottle?.id]);

  const save = useMutation({
    mutationFn: (payload: {
      purchasePrice: number | null;
      drinkUntil: string | null;
      openedDrinkBy?: string | null;
      sources: string[];
      sourceNote: string | null;
    }) => patch(`/api/bottles/${bottle?.id}`, payload),
    onSuccess: () => {
      showSuccess(t('wineDetail.bottleUpdated'));
      onDone();
      onClose();
    },
    onError: (error) => showError(error, t('errors.generic')),
  });

  return (
    <Modal opened={modalOpened} onClose={onClose} title={t('wineDetail.editBottle')} size='md'>
      <Stack>
        {bottle?.wineName && (
          <Text fw={600}>
            {bottle.wineName}
            {bottle.year != null ? ` · ${bottle.year}` : ''}
          </Text>
        )}
        <SimpleGrid cols={{ base: 1, xs: 2 }} spacing='sm'>
          <NumberField
            label={t('wineDetail.purchasePrice')}
            min={0}
            decimalScale={2}
            value={form.values.purchasePrice}
            onChange={(value) => form.setFieldValue('purchasePrice', value ?? '')}
          />
          <DateInput
            label={t('wineForm.drinkUntil')}
            description={
              bottle?.status === 'opened'
                ? t('wineDetail.openedDrinkByHint')
                : bottle && bottle.drinkUntil == null && bottle.effectiveDrinkUntil
                  ? t('wineDetail.drinkUntilInheritedHint', {
                      date: formatDate(bottle.effectiveDrinkUntil, locale),
                    })
                  : t('wineDetail.drinkUntilOverrideHint')
            }
            valueFormat='YYYY-MM-DD'
            clearable
            value={form.values.deadline}
            onChange={(value) => form.setFieldValue('deadline', value || null)}
          />
        </SimpleGrid>
        <TagsInput
          label={t('bottleDialog.source')}
          description={t('wineForm.tagsHint')}
          data={sourceOptions}
          {...form.getInputProps('sources')}
        />
        <Textarea label={t('bottleDialog.sourceNote')} autosize minRows={2} {...form.getInputProps('sourceNote')} />
        <Group justify='flex-end'>
          <Button variant='default' onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button
            loading={save.isPending}
            disabled={!form.isDirty()}
            onClick={() => {
              const selectedDeadline = form.values.deadline || null;
              let drinkUntil: string | null;
              let openedDrinkBy: string | null | undefined;
              if (bottle?.status === 'opened') {
                // Для открытой бутылки единственное поле «Выпить до» редактирует срок «допить до».
                const inheritedDeadline = bottle.openedDrinkBy == null ? (bottle.effectiveDrinkUntil ?? null) : null;
                openedDrinkBy =
                  bottle.openedDrinkBy == null && selectedDeadline != null && selectedDeadline === inheritedDeadline
                    ? null
                    : selectedDeadline;
                drinkUntil = bottle.drinkUntil ?? null;
              } else {
                const inheritedDrinkUntil = bottle?.drinkUntil == null ? (bottle?.effectiveDrinkUntil ?? null) : null;
                // Если пользователь не менял унаследованную дату винтажа, не создаём лишнее переопределение.
                drinkUntil =
                  bottle?.drinkUntil == null && selectedDeadline != null && selectedDeadline === inheritedDrinkUntil
                    ? null
                    : selectedDeadline;
              }
              save.mutate({
                purchasePrice: form.values.purchasePrice === '' ? null : Number(form.values.purchasePrice),
                drinkUntil,
                openedDrinkBy,
                sources: form.values.sources,
                sourceNote: form.values.sourceNote.trim() || null,
              });
            }}
          >
            {t('common.save')}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}

interface OpenProps {
  opened: boolean;
  bottle: { id: string; wineName?: string; year?: number } | null;
  onClose: () => void;
  onDone: () => void;
}

function todayDateOnly(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

export function OpenBottleModal({ opened: modalOpened, bottle, onClose, onDone }: OpenProps) {
  const { t } = useI18n();
  const form = useForm({
    mode: 'controlled',
    initialValues: { reason: '', days: 3 as number | '', openedOn: todayDateOnly() },
  });

  useEffect(() => {
    if (!modalOpened) return;
    form.setValues({ reason: '', days: 3, openedOn: todayDateOnly() });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modalOpened, bottle?.id]);

  const open = useMutation({
    mutationFn: (payload: { reason: string | null; days: number; openedOn: string }) =>
      post(`/api/bottles/${bottle?.id}/open`, payload),
    onSuccess: () => {
      showSuccess(t('bottleDialog.openedSuccess'));
      onDone();
      onClose();
    },
    onError: (error) => showError(error, t('errors.generic')),
  });

  return (
    <Modal opened={modalOpened} onClose={onClose} title={t('wineDetail.openBottleFull')} size='md'>
      <Stack>
        {bottle?.wineName && (
          <Text fw={600}>
            {bottle.wineName}
            {bottle.year != null ? ` · ${bottle.year}` : ''}
          </Text>
        )}
        <SimpleGrid cols={{ base: 1, xs: 2 }} spacing='sm'>
          <DateInput
            label={t('wineDetail.openedOn')}
            valueFormat='YYYY-MM-DD'
            maxDate={new Date()}
            value={form.values.openedOn}
            onChange={(value) => form.setFieldValue('openedOn', value || todayDateOnly())}
          />
          <NumberField
            label={t('wineDetail.openDays')}
            min={1}
            max={365}
            allowDecimal={false}
            value={form.values.days}
            onChange={(value) => form.setFieldValue('days', value ?? '')}
          />
        </SimpleGrid>
        <Textarea label={t('wineDetail.openReason')} autosize minRows={2} {...form.getInputProps('reason')} />
        <Group justify='flex-end'>
          <Button variant='default' onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button
            loading={open.isPending}
            onClick={() =>
              open.mutate({
                reason: form.values.reason.trim() || null,
                days: Number(form.values.days || 3),
                openedOn: form.values.openedOn || todayDateOnly(),
              })
            }
          >
            {t('wineDetail.openBottleFull')}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}

interface QuickAddProps {
  opened: boolean;
  onClose: () => void;
  onDone: () => void;
}

export function QuickAddBottleModal({ opened: modalOpened, onClose, onDone }: QuickAddProps) {
  const { t } = useI18n();
  const [wineId, setWineId] = useState<string | null>(null);
  const [vintageId, setVintageId] = useState<string | null>(null);
  const [count, setCount] = useState<number | ''>(1);

  const wines = useQuery({
    queryKey: ['wines', 'quick-add'],
    queryFn: () => get<{ items: WineListItem[] }>('/api/wines?sort=name').then((result) => result.items),
    enabled: modalOpened,
    staleTime: 0,
  });
  const wineDetail = useQuery({
    queryKey: ['wine', wineId],
    queryFn: () => get<{ wine: WineDetail }>(`/api/wines/${wineId}`).then((result) => result.wine),
    enabled: modalOpened && Boolean(wineId),
  });

  useEffect(() => {
    if (!modalOpened) return;
    setWineId(null);
    setVintageId(null);
    setCount(1);
  }, [modalOpened]);

  useEffect(() => {
    setVintageId(null);
  }, [wineId]);

  useEffect(() => {
    if (!wineDetail.data) return;
    const vintages = wineDetail.data.vintages;
    setVintageId((current) =>
      current && vintages.some((vintage) => vintage.id === current) ? current : (vintages[0]?.id ?? null),
    );
  }, [wineDetail.data]);

  const save = useMutation({
    mutationFn: (payload: Record<string, unknown>) => post('/api/bottles', payload),
    onSuccess: () => {
      showSuccess(t('wineDetail.bottleAdded'));
      onDone();
      onClose();
    },
    onError: (error) => showError(error, t('errors.generic')),
  });
  const saveBulk = useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      post<{ result: { created: number; requested: number } }>('/api/bottles/bulk', payload),
    onSuccess: (result) => {
      showSuccess(t('wineDetail.bottlesAdded', { count: result.result.created, requested: result.result.requested }));
      onDone();
      onClose();
    },
    onError: (error) => showError(error, t('errors.generic')),
  });

  const wineOptions = (wines.data ?? []).map((wine) => ({
    value: wine.id,
    label:
      wine.minYear != null
        ? `${wine.name} · ${wine.minYear}${wine.maxYear != null && wine.maxYear !== wine.minYear ? `–${wine.maxYear}` : ''}`
        : wine.name,
  }));
  const vintageOptions = (wineDetail.data?.vintages ?? []).map((vintage) => ({
    value: vintage.id,
    label: `${vintage.year} · ${t('wines.stock', { count: vintage.inStock })}`,
  }));

  const submit = () => {
    if (!vintageId) return;
    const n = Math.max(1, Math.min(500, Math.floor(Number(count || 1))));
    const base = { vintageId, shelfId: null, purchasePrice: null, drinkUntil: null };
    if (n === 1) {
      save.mutate({ ...base, rowIndex: null, colIndex: null });
    } else {
      saveBulk.mutate({ ...base, count: n });
    }
  };

  const noVintages = Boolean(wineDetail.data && wineDetail.data.vintages.length === 0);

  return (
    <Modal opened={modalOpened} onClose={onClose} title={t('wineDetail.addBottle')} size='md'>
      <Stack>
        {wines.isError && <Alert color='red'>{t('errors.generic')}</Alert>}
        {wines.data && wines.data.length === 0 && <Alert color='orange'>{t('wines.empty')}</Alert>}
        <AdaptiveSelect
          label={t('wineDetail.chooseWine')}
          data={wineOptions}
          value={wineId}
          onChange={(value) => setWineId(value || null)}
          searchable
          clearable
          placeholder={t('wineDetail.chooseWinePlaceholder')}
          nothingFoundMessage={t('common.none')}
          disabled={!wines.data || wines.data.length === 0}
        />
        {noVintages ? (
          <Alert color='orange'>{t('wineDetail.noVintagesToAdd')}</Alert>
        ) : (
          <>
            <SimpleGrid cols={{ base: 1, xs: 2 }} spacing='sm'>
              <AdaptiveSelect
                label={t('wineDetail.chooseVintage')}
                data={vintageOptions}
                value={vintageId}
                onChange={(value) => setVintageId(value || null)}
                allowDeselect={false}
                disabled={!wineId || wineDetail.isLoading}
              />
              <NumberField
                label={t('wineDetail.count')}
                min={1}
                max={500}
                allowDecimal={false}
                value={count}
                onChange={(value) => setCount(value ?? '')}
              />
            </SimpleGrid>
            <Text size='xs' c='dimmed'>
              {t('wineDetail.addBottleHint')}
            </Text>
          </>
        )}
        <Group justify='flex-end'>
          <Button variant='default' onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button
            loading={save.isPending || saveBulk.isPending}
            disabled={!vintageId || count === '' || Number(count) < 1}
            onClick={submit}
          >
            {t('common.add')}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}

interface ConsumeProps {
  opened: boolean;
  bottle: { id: string; wineName?: string; year?: number } | null;
  onClose: () => void;
  onDone: () => void;
}

export function ConsumeBottleModal({ opened: modalOpened, bottle, onClose, onDone }: ConsumeProps) {
  const { t } = useI18n();
  const form = useForm({
    mode: 'controlled',
    initialValues: { consumedOn: todayDateOnly() },
  });

  useEffect(() => {
    if (!modalOpened) return;
    form.setValues({ consumedOn: todayDateOnly() });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modalOpened, bottle?.id]);

  const consume = useMutation({
    mutationFn: (payload: { note: string | null; consumedOn: string }) =>
      post(`/api/bottles/${bottle?.id}/consume`, payload),
    onSuccess: () => {
      showSuccess(t('bottleDialog.consumedSuccess'));
      onDone();
      onClose();
    },
    onError: (error) => showError(error, t('errors.generic')),
  });

  return (
    <Modal opened={modalOpened} onClose={onClose} title={t('wineDetail.consumeBottle')} size='md'>
      <Stack>
        {bottle?.wineName && (
          <Text fw={600}>
            {bottle.wineName}
            {bottle.year != null ? ` · ${bottle.year}` : ''}
          </Text>
        )}
        <Text size='sm' c='dimmed'>
          {t('wineDetail.confirmConsumeBottle')}
        </Text>
        <DateInput
          label={t('wineDetail.consumedOn')}
          description={t('wineDetail.consumedOnHint')}
          valueFormat='YYYY-MM-DD'
          maxDate={new Date()}
          value={form.values.consumedOn}
          onChange={(value) => form.setFieldValue('consumedOn', value || todayDateOnly())}
        />
        <Group justify='flex-end'>
          <Button variant='default' onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button
            loading={consume.isPending}
            onClick={() =>
              consume.mutate({
                note: null,
                consumedOn: form.values.consumedOn || todayDateOnly(),
              })
            }
          >
            {t('common.confirm')}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}
