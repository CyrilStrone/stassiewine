import type { DictionaryKind } from '@stassiewine/contracts';
import { useMutation } from '@tanstack/react-query';
import { Button, Modal, SimpleGrid, Stack, TextInput } from '@ui/core';
import { useForm } from '@ui/form';
import { useEffect } from 'react';
import { patch, post } from '../lib/api';
import { useI18n } from '../lib/i18n';
import type { MessageKey } from '../lib/messages';
import type { DictionaryItem } from '../lib/types';
import { showError, showSuccess } from '../lib/ui';
import { CountrySelect } from './CountrySelect';
import { KIND_DEFAULTS } from './dictionaryMeta';

interface DictionaryFormModalProps {
  opened: boolean;
  kind: DictionaryKind;
  item: DictionaryItem | null;
  onClose: () => void;
  onSaved: () => void;
}

export function DictionaryFormModal({ opened, kind, item, onClose, onSaved }: DictionaryFormModalProps) {
  const { t } = useI18n();
  const form = useForm({
    mode: 'controlled',
    initialValues: {
      name: '',
      countryCode: null as string | null,
      region: '',
      website: '',
    },
    validate: { name: (value) => (value.trim() ? null : t('wineForm.nameRequired')) },
  });

  useEffect(() => {
    if (!opened) return;
    if (item) {
      form.setValues({
        name: item.name,
        countryCode: item.countryCode,
        region: item.region ?? '',
        website: item.website ?? '',
      });
    } else {
      form.setValues({ name: '', countryCode: null, region: '', website: '' });
    }
    form.resetDirty();
    form.clearErrors();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opened, item?.id, kind]);

  const save = useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      item
        ? patch<{ item: DictionaryItem }>(`/api/dictionaries/${item.id}`, payload)
        : post<{ item: DictionaryItem }>('/api/dictionaries', payload),
    onSuccess: () => {
      showSuccess(t('dict.saved'));
      onSaved();
      onClose();
    },
    onError: (error) => showError(error, t('errors.generic')),
  });

  const submit = () => {
    const validation = form.validate();
    if (validation.hasErrors) return;
    save.mutate({
      kind,
      name: form.values.name.trim(),
      countryCode: form.values.countryCode,
      region: form.values.region.trim() || null,
      website: form.values.website.trim() || null,
      parentId: null,
    });
  };

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={`${item ? t('common.edit') : t('dict.add')} · ${t(KIND_DEFAULTS[kind] as MessageKey)}`}
      size='md'
    >
      <Stack>
        <TextInput
          label={t('dict.name')}
          required
          withAsterisk
          {...form.getInputProps('name')}
          error={form.errors.name}
        />
        {(kind === 'region' || kind === 'vineyard') && (
          <CountrySelect
            label={t('dict.country')}
            value={form.values.countryCode}
            onChange={(value) => form.setFieldValue('countryCode', value)}
          />
        )}
        {(kind === 'appellation' || kind === 'vineyard') && (
          <TextInput label={t('dict.regionField')} {...form.getInputProps('region')} />
        )}
        {kind === 'vineyard' && <TextInput label={t('dict.website')} {...form.getInputProps('website')} />}
        <SimpleGrid cols={2} spacing='xs'>
          <Button variant='default' onClick={onClose} fullWidth>
            {t('common.cancel')}
          </Button>
          <Button
            loading={save.isPending}
            disabled={!form.isDirty() || !form.values.name.trim()}
            onClick={submit}
            fullWidth
          >
            {t('common.save')}
          </Button>
        </SimpleGrid>
      </Stack>
    </Modal>
  );
}
