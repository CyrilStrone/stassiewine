import type { ShelfInput } from '@stassiewine/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Button, Group, Modal, Stack, Switch, TagsInput, Text, Textarea, TextInput } from '@ui/core';
import { useForm } from '@ui/form';
import { useEffect } from 'react';
import { post, put } from '../lib/api';
import { useI18n } from '../lib/i18n';
import type { Shelf, ShelfListItem } from '../lib/types';
import { showError, showSuccess } from '../lib/ui';
import { NumberField } from './NumberField';

interface ShelfFormModalProps {
  opened: boolean;
  shelf: Shelf | ShelfListItem | null;
  onClose: () => void;
  onSaved: (shelf: Shelf) => void;
}

export function ShelfFormModal({ opened, shelf, onClose, onSaved }: ShelfFormModalProps) {
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const form = useForm({
    mode: 'controlled',
    initialValues: {
      name: '',
      description: '',
      location: '',
      rows: 0 as number | '',
      cols: 0 as number | '',
      rowLabels: [] as string[],
      colLabels: [] as string[],
      transpose: false,
    },
    validate: {
      name: (value) => (value.trim() ? null : t('wineForm.nameRequired')),
    },
  });

  useEffect(() => {
    if (!opened) return;
    if (shelf) {
      form.setValues({
        name: shelf.name,
        description: shelf.description ?? '',
        location: shelf.location ?? '',
        rows: shelf.rows,
        cols: shelf.cols,
        rowLabels: shelf.rowLabels.filter(Boolean),
        colLabels: shelf.colLabels.filter(Boolean),
        transpose: shelf.transpose,
      });
    } else {
      form.setValues({
        name: '',
        description: '',
        location: '',
        rows: 0,
        cols: 0,
        rowLabels: [],
        colLabels: [],
        transpose: false,
      });
    }
    form.resetDirty();
    form.clearErrors();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opened, shelf?.id]);

  const save = useMutation({
    mutationFn: (input: ShelfInput) =>
      shelf ? put<{ shelf: Shelf }>(`/api/shelves/${shelf.id}`, input) : post<{ shelf: Shelf }>('/api/shelves', input),
    onSuccess: async (result) => {
      showSuccess(shelf ? t('shelves.updated') : t('shelves.created'));
      await queryClient.invalidateQueries({ queryKey: ['shelves'] });
      await queryClient.invalidateQueries({ queryKey: ['shelf', result.shelf.id] });
      await queryClient.invalidateQueries({ queryKey: ['bottles'] });
      onSaved(result.shelf);
      onClose();
    },
    onError: (error) => showError(error, t('errors.generic')),
  });

  const submit = () => {
    const validation = form.validate();
    if (validation.hasErrors) return;
    const rows = Number(form.values.rows || 0);
    const cols = Number(form.values.cols || 0);
    if ((rows === 0) !== (cols === 0)) {
      form.setFieldError('cols', t('shelves.gridHint'));
      return;
    }
    save.mutate({
      name: form.values.name.trim(),
      description: form.values.description.trim() || null,
      location: form.values.location.trim() || null,
      rows,
      cols,
      rowLabels: form.values.rowLabels.slice(0, rows),
      colLabels: form.values.colLabels.slice(0, cols),
      transpose: form.values.transpose,
    });
  };

  return (
    <Modal opened={opened} onClose={onClose} title={shelf ? t('shelves.edit') : t('shelves.add')} size='lg'>
      <Stack>
        <TextInput
          label={t('shelves.name')}
          required
          withAsterisk
          {...form.getInputProps('name')}
          error={form.errors.name}
        />
        <Textarea label={t('shelves.description')} autosize minRows={2} {...form.getInputProps('description')} />
        <TextInput label={t('shelves.location')} {...form.getInputProps('location')} />
        <Group grow align='flex-start'>
          <NumberField
            label={t('shelves.rows')}
            min={0}
            max={100}
            allowDecimal={false}
            value={form.values.rows}
            onChange={(value) => form.setFieldValue('rows', value ?? '')}
          />
          <NumberField
            label={t('shelves.cols')}
            min={0}
            max={100}
            allowDecimal={false}
            value={form.values.cols}
            onChange={(value) => form.setFieldValue('cols', value ?? '')}
            error={form.errors.cols}
          />
        </Group>
        <Text size='xs' c='dimmed'>
          {t('shelves.gridHint')}
        </Text>
        {Number(form.values.rows || 0) > 0 && Number(form.values.cols || 0) > 0 && (
          <>
            <TagsInput
              label={t('shelves.rowLabels')}
              description={t('shelves.labelsHint')}
              maxTags={Number(form.values.rows)}
              {...form.getInputProps('rowLabels')}
            />
            <TagsInput
              label={t('shelves.colLabels')}
              description={t('shelves.labelsHint')}
              maxTags={Number(form.values.cols)}
              {...form.getInputProps('colLabels')}
            />
            <Switch label={t('shelves.transpose')} {...form.getInputProps('transpose', { type: 'checkbox' })} />
          </>
        )}
        <Group justify='flex-end'>
          <Button variant='default' onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button loading={save.isPending} disabled={!form.isDirty() || !form.values.name.trim()} onClick={submit}>
            {t('common.save')}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}
