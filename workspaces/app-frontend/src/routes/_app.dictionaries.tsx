import {
  ActionIcon,
  Alert,
  Badge,
  Button,
  Group,
  Loader,
  Modal,
  NavLink,
  Paper,
  SimpleGrid,
  Stack,
  Text,
  TextInput,
  ThemeIcon,
} from '@mantine/core';
import { useForm } from '@mantine/form';
import { modals } from '@mantine/modals';
import { DICTIONARY_KINDS, type DictionaryKind } from '@stassiewine/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { CountrySelect } from '../components/CountrySelect';
import { NumberField } from '../components/NumberField';
import { PageHeader } from '../components/PageHeader';
import {
  Archive,
  ChevronRight,
  GlassWater,
  Globe2,
  Grape,
  MapPin,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  Wine,
} from '../components/ui/icon';
import { del, get, patch, post } from '../lib/api';
import { countryName } from '../lib/countries';
import { useI18n } from '../lib/i18n';
import type { MessageKey } from '../lib/messages';
import type { DictionaryItem } from '../lib/types';
import { showError, showSuccess } from '../lib/ui';

export const Route = createFileRoute('/_app/dictionaries')({
  validateSearch: (search: Record<string, unknown>): { kind?: DictionaryKind } => ({
    kind: DICTIONARY_KINDS.includes(search.kind as DictionaryKind) ? (search.kind as DictionaryKind) : undefined,
  }),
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

const KIND_ICONS: Record<DictionaryKind, typeof Grape> = {
  grape: Grape,
  region: Globe2,
  appellation: MapPin,
  vineyard: MapPin,
  food: GlassWater,
  attribute: Sparkles,
  source: Archive,
  volume: Wine,
};

function metadataLine(item: DictionaryItem, kind: DictionaryKind, locale: 'ru' | 'en'): string | null {
  const parts: string[] = [];
  if ((kind === 'region' || kind === 'vineyard') && item.countryCode) parts.push(countryName(item.countryCode, locale));
  if ((kind === 'appellation' || kind === 'vineyard') && item.region) parts.push(item.region);
  if (kind === 'vineyard' && item.website) parts.push(item.website);
  if (kind === 'volume' && item.volumeMl) parts.push(`${item.volumeMl} ml`);
  return parts.length > 0 ? parts.join(' · ') : null;
}

function DictionariesPage() {
  const { t, locale } = useI18n();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { kind } = Route.useSearch();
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

  if (!kind) {
    return (
      <Stack gap='lg' maw={760} w='100%'>
        <PageHeader title={t('dict.title')} />
        <Stack gap='xs'>
          {DICTIONARY_KINDS.map((item) => {
            const Icon = KIND_ICONS[item];
            const count = dictionaries.data?.filter((entry) => entry.kind === item).length;
            return (
              <NavLink
                key={item}
                component={Link as any}
                to='/dictionaries'
                search={{ kind: item }}
                label={
                  <Text fw={600} size='sm'>
                    {t(KIND_DEFAULTS[item] as MessageKey)}
                  </Text>
                }
                leftSection={
                  <ThemeIcon variant='light' size={36} radius='md'>
                    <Icon size={18} />
                  </ThemeIcon>
                }
                rightSection={
                  <Group gap={6} wrap='nowrap'>
                    {count != null && (
                      <Badge variant='light' tt='none'>
                        {count}
                      </Badge>
                    )}
                    <ChevronRight size={16} color='var(--mantine-color-dimmed)' />
                  </Group>
                }
                style={{
                  border: '1px solid var(--mantine-color-default-border)',
                  borderRadius: 'var(--mantine-radius-md)',
                  paddingTop: 10,
                  paddingBottom: 10,
                }}
              />
            );
          })}
        </Stack>
        {dictionaries.isLoading && (
          <Group justify='center' gap='sm' p='sm'>
            <Loader size='sm' />
            <Text c='dimmed' size='sm'>
              {t('common.loading')}
            </Text>
          </Group>
        )}
        {dictionaries.isError && <Alert color='red'>{t('errors.generic')}</Alert>}
      </Stack>
    );
  }

  const items = (dictionaries.data ?? []).filter((item) => item.kind === kind);
  const kindLabel = t(KIND_DEFAULTS[kind] as MessageKey);

  return (
    <Stack gap='lg' maw={860} w='100%'>
      <PageHeader
        title={kindLabel}
        back={{ to: '/dictionaries', label: t('dict.title'), search: {} }}
        actions={[
          {
            key: 'add',
            primary: true,
            node: (
              <Button leftSection={<Plus size={16} />} onClick={() => setModal({ opened: true, item: null })}>
                {t('dict.add')}
              </Button>
            ),
          },
        ]}
      />

      {dictionaries.isLoading && (
        <Paper withBorder p='xl' radius='md'>
          <Group justify='center' gap='sm'>
            <Loader size='sm' />
            <Text c='dimmed'>{t('common.loading')}</Text>
          </Group>
        </Paper>
      )}
      {dictionaries.isError && <Alert color='red'>{t('errors.generic')}</Alert>}

      {dictionaries.data && items.length === 0 && (
        <Paper withBorder p='xl' radius='md'>
          <Stack align='center' gap='sm'>
            <Text c='dimmed'>{t('dict.empty')}</Text>
            <Button
              variant='light'
              leftSection={<Plus size={16} />}
              onClick={() => setModal({ opened: true, item: null })}
            >
              {t('dict.add')}
            </Button>
          </Stack>
        </Paper>
      )}

      {items.length > 0 && (
        <Stack gap='xs'>
          {items.map((item) => {
            const meta = metadataLine(item, kind, locale);
            return (
              <Paper key={item.id} withBorder p='sm' radius='md'>
                <Group justify='space-between' align='flex-start' wrap='nowrap' gap='xs'>
                  <Stack gap={2} miw={0} style={{ flex: 1 }}>
                    <Text fw={600} style={{ overflowWrap: 'anywhere' }}>
                      {item.name}
                    </Text>
                    {meta && (
                      <Text size='xs' c='dimmed'>
                        {meta}
                      </Text>
                    )}
                    {item.wineCount != null && item.wineCount > 0 && (
                      <Text size='xs' c='dimmed'>
                        {t('dict.used', { count: item.wineCount })}
                      </Text>
                    )}
                  </Stack>
                  <Group gap={4} wrap='nowrap' style={{ flexShrink: 0 }}>
                    <ActionIcon
                      variant='light'
                      onClick={() => setModal({ opened: true, item })}
                      aria-label={t('common.edit')}
                    >
                      <Pencil size={16} />
                    </ActionIcon>
                    <ActionIcon
                      variant='light'
                      color='red'
                      onClick={() => confirmDelete(item)}
                      aria-label={t('common.delete')}
                    >
                      <Trash2 size={16} />
                    </ActionIcon>
                  </Group>
                </Group>
              </Paper>
            );
          })}
        </Stack>
      )}

      <DictionaryModal
        opened={modal.opened}
        kind={kind}
        item={modal.item}
        onClose={() => setModal({ opened: false, item: null })}
        onSaved={() => {
          void queryClient.invalidateQueries({ queryKey: ['dictionaries'] });
          void navigate({ to: '/dictionaries', search: { kind } });
        }}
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
        {kind === 'volume' && (
          <NumberField
            label={t('dict.volumeMl')}
            min={1}
            allowDecimal={false}
            value={form.values.volumeMl}
            onChange={(value) => form.setFieldValue('volumeMl', value ?? '')}
          />
        )}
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
