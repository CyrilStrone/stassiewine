import {
  ActionIcon,
  Alert,
  Badge,
  Button,
  Group,
  Loader,
  Modal,
  NumberInput,
  Stack,
  Table,
  Tabs,
  Text,
  TextInput,
  Title,
} from '@mantine/core';
import { useForm } from '@mantine/form';
import { modals } from '@mantine/modals';
import { DICTIONARY_KINDS, type DictionaryKind } from '@stassiewine/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createFileRoute } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { CountrySelect } from '../components/CountrySelect';
import { Pencil, Plus, Trash2 } from '../components/ui/icon';
import { del, get, patch, post } from '../lib/api';
import { countryName } from '../lib/countries';
import { useI18n } from '../lib/i18n';
import type { MessageKey } from '../lib/messages';
import type { DictionaryItem } from '../lib/types';
import { showError, showSuccess } from '../lib/ui';

export const Route = createFileRoute('/_app/dictionaries')({
  component: DictionariesPage,
});

const KIND_DEFAULTS: Record<DictionaryKind, string> = {
  grape: 'dict.grape',
  region: 'dict.region',
  appellation: 'dict.appellation',
  vineyard: 'dict.vineyard',
  food: 'dict.food',
  attribute: 'dict.attribute',
  source: 'dict.source',
  volume: 'dict.volume',
};

function DictionariesPage() {
  const { t, locale } = useI18n();
  const queryClient = useQueryClient();
  const [kind, setKind] = useState<DictionaryKind>('grape');
  const [modal, setModal] = useState<{ opened: boolean; item: DictionaryItem | null }>({ opened: false, item: null });

  const dictionaries = useQuery({
    queryKey: ['dictionaries'],
    queryFn: () => get<{ items: DictionaryItem[] }>('/api/dictionaries').then((result) => result.items),
  });

  const remove = useMutation({
    mutationFn: (id: string) => del(`/api/dictionaries/${id}`),
    onSuccess: async () => {
      showSuccess(t('common.deleted'));
      await queryClient.invalidateQueries({ queryKey: ['dictionaries'] });
      await queryClient.invalidateQueries({ queryKey: ['wine'] });
      await queryClient.invalidateQueries({ queryKey: ['wines'] });
    },
    onError: (error) => showError(error, t('errors.generic')),
  });

  const confirmDelete = (item: DictionaryItem) => {
    modals.openConfirmModal({
      title: t('common.delete'),
      children: <Text size='sm'>{t('dict.deleteConfirm', { name: item.name })}</Text>,
      labels: { confirm: t('common.delete'), cancel: t('common.cancel') },
      confirmProps: { color: 'red' },
      onConfirm: () => remove.mutate(item.id),
    });
  };

  const items = (dictionaries.data ?? []).filter((item) => item.kind === kind);

  return (
    <Stack gap='lg'>
      <Group justify='space-between' align='center' wrap='wrap'>
        <Title order={2}>{t('dict.title')}</Title>
        <Button leftSection={<Plus size={16} />} onClick={() => setModal({ opened: true, item: null })}>
          {t('dict.add')}
        </Button>
      </Group>

      <Tabs value={kind} onChange={(value) => value && setKind(value as DictionaryKind)}>
        <Tabs.List>
          {DICTIONARY_KINDS.map((item) => (
            <Tabs.Tab key={item} value={item}>
              {t(KIND_DEFAULTS[item] as MessageKey)}
              {dictionaries.data && (
                <Badge size='xs' variant='light' ml={6}>
                  {dictionaries.data.filter((entry) => entry.kind === item).length}
                </Badge>
              )}
            </Tabs.Tab>
          ))}
        </Tabs.List>
      </Tabs>

      {dictionaries.isLoading && (
        <Group justify='center' p='xl'>
          <Loader />
        </Group>
      )}
      {dictionaries.isError && <Alert color='red'>{t('errors.generic')}</Alert>}
      {!dictionaries.isLoading && items.length === 0 && (
        <Text c='dimmed' p='md'>
          {t('dict.empty')}
        </Text>
      )}
      {items.length > 0 && (
        <Table.ScrollContainer minWidth={600}>
          <Table striped highlightOnHover withTableBorder>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>{t('dict.name')}</Table.Th>
                {kind === 'region' && <Table.Th>{t('dict.country')}</Table.Th>}
                {kind === 'vineyard' && (
                  <>
                    <Table.Th>{t('dict.country')}</Table.Th>
                    <Table.Th>{t('dict.regionField')}</Table.Th>
                    <Table.Th>{t('dict.website')}</Table.Th>
                  </>
                )}
                {kind === 'appellation' && <Table.Th>{t('dict.regionField')}</Table.Th>}
                {kind === 'volume' && <Table.Th>{t('dict.volumeMl')}</Table.Th>}
                <Table.Th>{t('common.actions')}</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {items.map((item) => (
                <Table.Tr key={item.id}>
                  <Table.Td>
                    <Stack gap={0}>
                      <Text fw={600}>{item.name}</Text>
                      {item.wineCount != null && item.wineCount > 0 && (
                        <Text size='xs' c='dimmed'>
                          {t('dict.used', { count: item.wineCount })}
                        </Text>
                      )}
                    </Stack>
                  </Table.Td>
                  {kind === 'region' && (
                    <Table.Td>{item.countryCode ? countryName(item.countryCode, locale) : '—'}</Table.Td>
                  )}
                  {kind === 'vineyard' && (
                    <>
                      <Table.Td>{item.countryCode ? countryName(item.countryCode, locale) : '—'}</Table.Td>
                      <Table.Td>{item.region ?? '—'}</Table.Td>
                      <Table.Td>{item.website ? <Text size='sm'>{item.website}</Text> : '—'}</Table.Td>
                    </>
                  )}
                  {kind === 'appellation' && <Table.Td>{item.region ?? '—'}</Table.Td>}
                  {kind === 'volume' && <Table.Td>{item.volumeMl ?? '—'}</Table.Td>}
                  <Table.Td>
                    <Group gap={4} wrap='nowrap'>
                      <ActionIcon
                        variant='subtle'
                        onClick={() => setModal({ opened: true, item })}
                        aria-label={t('common.edit')}
                      >
                        <Pencil size={16} />
                      </ActionIcon>
                      <ActionIcon
                        variant='subtle'
                        color='red'
                        onClick={() => confirmDelete(item)}
                        aria-label={t('common.delete')}
                      >
                        <Trash2 size={16} />
                      </ActionIcon>
                    </Group>
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
      )}

      <DictionaryModal
        opened={modal.opened}
        kind={kind}
        item={modal.item}
        onClose={() => setModal({ opened: false, item: null })}
        onSaved={() => void queryClient.invalidateQueries({ queryKey: ['dictionaries'] })}
      />
    </Stack>
  );
}

interface DictionaryModalProps {
  opened: boolean;
  kind: DictionaryKind;
  item: DictionaryItem | null;
  onClose: () => void;
  onSaved: () => void;
}

function DictionaryModal({ opened, kind, item, onClose, onSaved }: DictionaryModalProps) {
  const { t } = useI18n();
  const form = useForm({
    initialValues: {
      name: '',
      countryCode: null as string | null,
      region: '',
      website: '',
      volumeMl: '' as number | '',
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
        volumeMl: item.volumeMl ?? '',
      });
    } else {
      form.setValues({ name: '', countryCode: null, region: '', website: '', volumeMl: '' });
    }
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
      volumeMl: form.values.volumeMl === '' ? null : Number(form.values.volumeMl),
      parentId: null,
    });
  };

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={`${item ? t('common.edit') : t('dict.add')} · ${t(KIND_DEFAULTS[kind] as MessageKey)}`}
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
        {kind === 'volume' && (
          <NumberInput
            label={t('dict.volumeMl')}
            min={1}
            value={form.values.volumeMl}
            onChange={(value) => form.setFieldValue('volumeMl', typeof value === 'number' ? value : '')}
          />
        )}
        <Group justify='flex-end'>
          <Button variant='default' onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button loading={save.isPending} onClick={submit}>
            {t('common.save')}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}
