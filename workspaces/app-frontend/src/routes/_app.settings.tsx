import {
  Alert,
  Autocomplete,
  Badge,
  Button,
  Card,
  ColorSwatch,
  Divider,
  Group,
  Loader,
  PasswordInput,
  Select,
  SimpleGrid,
  Stack,
  Switch,
  Text,
  TextInput,
  Title,
} from '@mantine/core';
import {
  CURRENCIES,
  type Currency,
  type Locale,
  MANTINE_PRIMARY_COLORS,
  type PrimaryColor,
  type SettingsInput,
  THEME_MODES,
  THEME_PRESETS,
  type ThemeMode,
  type ThemePreset,
} from '@stassiewine/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { type FormEvent, useEffect, useMemo, useState } from 'react';
import { PageHeader } from '../components/PageHeader';
import { Bell, Bot, MapPin, Palette, Shield, Users } from '../components/ui/icon';
import { get, post, put } from '../lib/api';
import { useI18n } from '../lib/i18n';
import {
  disablePush,
  enablePush,
  getPushSupport,
  type PushClientState,
  PushError,
  type PushErrorCode,
  type PushStatusResponse,
  readPushState,
} from '../lib/push';
import { ME_QUERY_KEY, useMe, writeCachedAppearance } from '../lib/queries';
import type { AiSettings, User } from '../lib/types';
import { showError, showSuccess } from '../lib/ui';

export const Route = createFileRoute('/_app/settings')({
  component: SettingsPage,
});

type AiPreset = 'openai' | 'openrouter' | 'groq' | 'ollama' | 'custom';

const AI_PRESETS: Array<{ id: AiPreset; baseUrl: string }> = [
  { id: 'openai', baseUrl: 'https://api.openai.com/v1' },
  { id: 'openrouter', baseUrl: 'https://openrouter.ai/api/v1' },
  { id: 'groq', baseUrl: 'https://api.groq.com/openai/v1' },
  { id: 'ollama', baseUrl: 'http://localhost:11434/v1' },
  { id: 'custom', baseUrl: '' },
];

function detectedTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

const DETECTED_TIMEZONE = detectedTimeZone();

function timeZoneOffsetLabel(zone: string): string {
  try {
    const parts = new Intl.DateTimeFormat('en-US', { timeZone: zone, timeZoneName: 'shortOffset' }).formatToParts(
      new Date(),
    );
    const name = parts.find((part) => part.type === 'timeZoneName')?.value?.replace('GMT', 'UTC') ?? '';
    return name && name !== zone ? ` (${name})` : '';
  } catch {
    return '';
  }
}

const TIMEZONE_OPTIONS: Array<{ value: string; label: string }> = (() => {
  const intl = Intl as typeof Intl & { supportedValuesOf?: (key: 'timeZone') => string[] };
  const zones = intl.supportedValuesOf?.('timeZone') ?? [];
  const all = [...new Set(['UTC', ...zones])];
  return all
    .map((zone) => ({ value: zone, label: `${zone.replaceAll('_', ' ')}${timeZoneOffsetLabel(zone)}` }))
    .sort((a, b) => {
      if (a.value === 'UTC') return -1;
      if (b.value === 'UTC') return 1;
      return a.label.localeCompare(b.label);
    });
})();

function settingsPayload(user: User, patch: Partial<SettingsInput> = {}): SettingsInput {
  return {
    locale: (patch.locale ?? user.locale) as Locale,
    currency: (patch.currency ?? user.currency) as Currency,
    gridColumns: patch.gridColumns !== undefined ? patch.gridColumns : user.gridColumns,
    compactList: patch.compactList ?? user.compactList,
    theme: (patch.theme ?? user.theme) as ThemeMode,
    primaryColor: (patch.primaryColor ?? user.primaryColor) as PrimaryColor,
    themePreset: (patch.themePreset ?? user.themePreset) as ThemePreset,
    remindersEnabled: patch.remindersEnabled ?? user.remindersEnabled,
    notifyEmail: patch.notifyEmail !== undefined ? patch.notifyEmail : user.notifyEmail,
    timezone: patch.timezone ?? user.timezone,
  };
}

function SettingsPage() {
  const { t, locale, setLocale } = useI18n();
  const me = useMe();
  const user = me.data!;
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const [notifyEmail, setNotifyEmail] = useState(user.notifyEmail ?? '');
  const [timezone, setTimezone] = useState(user.timezone);
  useEffect(() => {
    setNotifyEmail(user.notifyEmail ?? '');
    setTimezone(user.timezone);
  }, [user.notifyEmail, user.timezone]);

  const saveSettings = useMutation({
    mutationFn: (payload: SettingsInput) => put<{ user: User }>('/api/settings', payload),
    onSuccess: (result) => {
      queryClient.setQueryData(ME_QUERY_KEY, result.user);
      writeCachedAppearance(result.user);
      setLocale(result.user.locale);
    },
    onError: (error) => showError(error, t('errors.generic')),
  });

  const apply = (patch: Partial<SettingsInput>) => {
    const previous = user;
    const payload = settingsPayload(user, patch);
    const optimistic = { ...user, ...payload } as User;
    queryClient.setQueryData(ME_QUERY_KEY, optimistic);
    writeCachedAppearance(optimistic);
    if (patch.locale) setLocale(patch.locale);
    saveSettings.mutate(payload, {
      onError: (error) => {
        queryClient.setQueryData(ME_QUERY_KEY, previous);
        writeCachedAppearance(previous);
        setLocale(previous.locale);
        showError(error, t('errors.generic'));
      },
    });
  };

  const applyAsync = async (patch: Partial<SettingsInput>) => {
    const previous = user;
    const payload = settingsPayload(user, patch);
    const optimistic = { ...user, ...payload } as User;
    queryClient.setQueryData(ME_QUERY_KEY, optimistic);
    writeCachedAppearance(optimistic);
    try {
      const result = await saveSettings.mutateAsync(payload);
      queryClient.setQueryData(ME_QUERY_KEY, result.user);
      writeCachedAppearance(result.user);
      return result.user;
    } catch (error) {
      queryClient.setQueryData(ME_QUERY_KEY, previous);
      writeCachedAppearance(previous);
      throw error;
    }
  };

  const notificationDetailsDirty =
    notifyEmail.trim() !== (user.notifyEmail ?? '').trim() || timezone.trim() !== user.timezone.trim();

  const saveNotificationDetails = (timezoneOverride?: string) => {
    const nextTimeZone = (timezoneOverride ?? timezone).trim() || 'UTC';
    saveSettings.mutate(settingsPayload(user, { notifyEmail: notifyEmail.trim() || null, timezone: nextTimeZone }), {
      onSuccess: (result) => {
        setTimezone(result.user.timezone);
        queryClient.setQueryData(ME_QUERY_KEY, result.user);
        writeCachedAppearance(result.user);
        showSuccess(t('settings.saved'));
      },
    });
  };

  const timezoneOptions = TIMEZONE_OPTIONS.some((option) => option.value === timezone)
    ? TIMEZONE_OPTIONS
    : [{ value: timezone, label: timezone }, ...TIMEZONE_OPTIONS];

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const changePassword = useMutation({
    mutationFn: () => post('/api/auth/password', { currentPassword, newPassword }),
    onSuccess: async () => {
      showSuccess(t('settings.passwordChanged'));
      queryClient.setQueryData(ME_QUERY_KEY, null);
      await navigate({ to: '/login' });
    },
    onError: (error) => showError(error, t('errors.generic')),
  });

  const aiSettings = useQuery({
    queryKey: ['ai-settings'],
    queryFn: () => get<{ settings: AiSettings }>('/api/ai/settings').then((result) => result.settings),
  });
  const [aiBaseUrl, setAiBaseUrl] = useState('https://api.openai.com/v1');
  const [aiModel, setAiModel] = useState('');
  const [aiKey, setAiKey] = useState('');
  const [aiPreset, setAiPreset] = useState<AiPreset>('openai');
  const [aiModels, setAiModels] = useState<string[]>([]);
  const [aiTest, setAiTest] = useState<{ status: 'idle' | 'ok' | 'error'; message?: string }>({ status: 'idle' });

  useEffect(() => {
    if (!aiSettings.data) return;
    setAiBaseUrl(aiSettings.data.baseUrl);
    setAiModel(aiSettings.data.model);
    const matched = AI_PRESETS.find((preset) => preset.baseUrl === aiSettings.data?.baseUrl.replace(/\/+$/, ''));
    setAiPreset(matched?.id ?? 'custom');
    setAiModels([]);
    setAiTest({ status: 'idle' });
  }, [aiSettings.data]);

  const changeBaseUrl = (value: string) => {
    setAiBaseUrl(value);
    setAiModels([]);
    setAiTest({ status: 'idle' });
    const matched = AI_PRESETS.find((preset) => preset.baseUrl === value.replace(/\/+$/, ''));
    setAiPreset(matched?.id ?? 'custom');
  };

  const testAiConnection = useMutation({
    mutationFn: () =>
      post<{ models: string[] }>('/api/ai/models', {
        baseUrl: aiBaseUrl.trim(),
        ...(aiKey.trim() ? { apiKey: aiKey.trim() } : {}),
      }),
    onSuccess: (result) => {
      setAiModels(result.models);
      setAiTest({ status: 'ok' });
      showSuccess(t('settings.aiConnected', { count: result.models.length }));
    },
    onError: (error) => {
      setAiModels([]);
      setAiTest({ status: 'error', message: error instanceof Error ? error.message : t('settings.aiConnectionError') });
      showError(error, t('settings.aiConnectionError'));
    },
  });

  const saveAi = useMutation({
    mutationFn: (apiKey?: string) => {
      const payload: { baseUrl: string; model: string; apiKey?: string } = {
        baseUrl: aiBaseUrl.trim(),
        model: aiModel.trim(),
      };
      if (apiKey !== undefined) payload.apiKey = apiKey;
      return put<{ settings: AiSettings }>('/api/ai/settings', payload);
    },
    onSuccess: async () => {
      showSuccess(t('settings.aiSaved'));
      setAiKey('');
      await queryClient.invalidateQueries({ queryKey: ['ai-settings'] });
    },
    onError: (error) => showError(error, t('errors.generic')),
  });

  const pushSupport = useMemo(() => getPushSupport(), []);
  const [pushClient, setPushClient] = useState<PushClientState | null>(null);
  const [pushBusy, setPushBusy] = useState(false);
  const [pushError, setPushError] = useState<PushErrorCode | null>(null);
  const pushStatus = useQuery({
    queryKey: ['push-status'],
    queryFn: () => get<PushStatusResponse>('/api/push/status'),
    staleTime: 60_000,
  });
  const emailConfigured = Boolean(pushStatus.data?.emailConfigured);

  useEffect(() => {
    let active = true;
    void readPushState().then((state) => {
      if (active) setPushClient(state);
    });
    return () => {
      active = false;
    };
  }, []);

  const pushSubscribed = Boolean(
    user.remindersEnabled && pushClient?.subscribed && (pushStatus.data?.subscriptions ?? 0) > 0,
  );

  const syncPushState = async () => {
    const [clientState, status] = await Promise.all([readPushState(), get<PushStatusResponse>('/api/push/status')]);
    setPushClient(clientState);
    queryClient.setQueryData(['push-status'], status);
  };

  const togglePush = async (enabled: boolean) => {
    setPushError(null);
    if (!pushSupport.supported) {
      setPushError(pushSupport.reason);
      return;
    }
    setPushBusy(true);
    let subscribed = false;
    try {
      if (enabled) {
        let status = pushStatus.data;
        if (!status) {
          status = await get<PushStatusResponse>('/api/push/status');
          queryClient.setQueryData(['push-status'], status);
        }
        await enablePush(status.publicKey);
        subscribed = true;
        await applyAsync({ remindersEnabled: true });
        await syncPushState();
      } else {
        await disablePush();
        await applyAsync({ remindersEnabled: false });
        await syncPushState();
      }
    } catch (error) {
      if (subscribed) {
        await disablePush().catch(() => undefined);
      }
      if (error instanceof PushError) {
        setPushError(error.code);
      } else {
        setPushError('failed');
      }
      setPushClient(await readPushState());
    } finally {
      setPushBusy(false);
    }
  };

  const testPush = useMutation({
    mutationFn: () => post<{ result: { sent: number; failed: number; removed: number } }>('/api/push/test', {}),
    onSuccess: (response) => {
      if (response.result.sent > 0) {
        showSuccess(t('settings.pushTestSent', { count: response.result.sent }));
      } else {
        showError(null, t('settings.pushTestFailed'));
      }
    },
    onError: (error) => showError(error, t('settings.pushTestFailed')),
  });

  const pushErrorMessage = (code: PushErrorCode): string => {
    if (code === 'ios-install') return t('settings.pushIosInstall');
    if (code === 'unsupported') return t('settings.pushUnsupported');
    if (code === 'denied') return t('settings.pushDenied');
    return t('settings.pushEnableError');
  };

  const aiDirty = Boolean(
    aiSettings.data &&
      (aiBaseUrl.trim() !== aiSettings.data.baseUrl.trim() ||
        aiModel.trim() !== aiSettings.data.model.trim() ||
        aiKey.trim().length > 0),
  );

  const colorOptions = MANTINE_PRIMARY_COLORS.map((color) => ({
    value: color,
    label: t(`settings.colors.${color}`),
  }));
  const gridOptions = [
    { value: 'auto', label: t('settings.auto') },
    ...[1, 2, 3, 4, 5, 6].map((value) => ({ value: String(value), label: String(value) })),
  ];

  return (
    <Stack gap='lg' maw={920}>
      <PageHeader title={t('settings.title')} />

      <Card withBorder p={{ base: 'md', sm: 'lg' }} radius='md'>
        <Stack gap='md'>
          <Group gap='xs'>
            <Palette size={20} />
            <Title order={4}>{t('settings.preferences')}</Title>
          </Group>
          <SimpleGrid cols={{ base: 1, sm: 2 }} spacing='sm'>
            <Select
              label={t('settings.locale')}
              data={[
                { value: 'ru', label: t('language.ru') },
                { value: 'en', label: t('language.en') },
              ]}
              value={locale}
              onChange={(value) => value && apply({ locale: value as Locale })}
              allowDeselect={false}
            />
            <Select
              label={t('settings.currency')}
              data={CURRENCIES.map((currency) => ({ value: currency, label: currency }))}
              value={user.currency}
              onChange={(value) => value && apply({ currency: value as Currency })}
              allowDeselect={false}
            />
            <Select
              label={t('settings.theme')}
              data={THEME_MODES.map((mode) => ({ value: mode, label: t(`settings.theme.${mode}` as any) }))}
              value={user.theme}
              onChange={(value) => value && apply({ theme: value as ThemeMode })}
              allowDeselect={false}
            />
            <Select
              label={t('settings.themePreset')}
              description={t('settings.themePresetHint')}
              data={THEME_PRESETS.map((preset) => ({
                value: preset,
                label: t(`settings.themePreset.${preset}` as any),
              }))}
              value={user.themePreset}
              onChange={(value) => value && apply({ themePreset: value as ThemePreset })}
              allowDeselect={false}
            />
          </SimpleGrid>
          <Select
            label={t('settings.primaryColor')}
            data={colorOptions}
            value={user.primaryColor}
            onChange={(value) => value && apply({ primaryColor: value as PrimaryColor })}
            allowDeselect={false}
            renderOption={({ option }) => (
              <Group gap='xs'>
                <ColorSwatch color={`var(--mantine-color-${option.value}-6)`} size={16} />
                <Text size='sm'>{option.label}</Text>
              </Group>
            )}
          />
          <Text size='xs' c='dimmed'>
            {t('settings.currencyHint')}
          </Text>
          <Group gap='xs'>
            {MANTINE_PRIMARY_COLORS.map((color) => (
              <ColorSwatch
                key={color}
                component='button'
                color={`var(--mantine-color-${color}-6)`}
                size={28}
                style={{
                  cursor: 'pointer',
                  outline: user.primaryColor === color ? '2px solid var(--mantine-color-text)' : undefined,
                }}
                onClick={() => apply({ primaryColor: color as PrimaryColor })}
                aria-label={t(`settings.colors.${color}`)}
              />
            ))}
          </Group>
          <SimpleGrid cols={{ base: 1, xs: 2 }} spacing='sm' style={{ alignItems: 'end' }}>
            <Select
              label={t('settings.gridColumns')}
              data={gridOptions}
              value={user.gridColumns ? String(user.gridColumns) : 'auto'}
              onChange={(value) => apply({ gridColumns: !value || value === 'auto' ? null : Number(value) })}
              allowDeselect={false}
            />
            <Switch
              label={t('settings.compactList')}
              checked={user.compactList}
              onChange={(event) => apply({ compactList: event.currentTarget.checked })}
              mb={8}
            />
          </SimpleGrid>
        </Stack>
      </Card>

      <Card withBorder p={{ base: 'md', sm: 'lg' }} radius='md'>
        <Stack gap='md'>
          <Group gap='xs'>
            <Bell size={20} />
            <Title order={4}>{t('settings.notifications')}</Title>
          </Group>
          <Stack gap='xs'>
            <Switch
              label={t('settings.remindersEnabled')}
              description={t('settings.pushHint')}
              checked={pushSubscribed}
              disabled={!pushSupport.supported || pushClient === null || pushStatus.isPending || pushBusy}
              onChange={(event) => void togglePush(event.currentTarget.checked)}
            />
            {!pushSupport.supported && (
              <Alert color='yellow' variant='light' p='xs'>
                {pushSupport.reason === 'ios-install' ? t('settings.pushIosInstall') : t('settings.pushUnsupported')}
              </Alert>
            )}
            {pushSupport.supported && pushClient?.permission === 'denied' && !pushError && (
              <Alert color='yellow' variant='light' p='xs'>
                {t('settings.pushDenied')}
              </Alert>
            )}
            {pushError && (
              <Alert color='red' variant='light' p='xs'>
                {pushErrorMessage(pushError)}
              </Alert>
            )}
            <Group gap='xs' w='100%'>
              <Button
                variant='light'
                leftSection={<Bell size={16} />}
                loading={testPush.isPending}
                disabled={!pushSupport.supported || !pushSubscribed || pushBusy}
                onClick={() => testPush.mutate()}
                w={{ base: '100%', xs: 'auto' }}
              >
                {t('settings.pushTest')}
              </Button>
            </Group>
          </Stack>
          <Divider />
          <Stack gap='xs'>
            <Title order={5}>{emailConfigured ? t('settings.deliveryTitle') : t('settings.timezoneSection')}</Title>
            <Text size='xs' c='dimmed'>
              {emailConfigured ? t('settings.emailFallbackHint') : t('settings.timezoneHint')}
            </Text>
          </Stack>
          <SimpleGrid cols={{ base: 1, sm: 2 }} spacing='sm'>
            {emailConfigured && (
              <TextInput
                label={t('settings.notifyEmail')}
                type='email'
                value={notifyEmail}
                onChange={(event) => setNotifyEmail(event.currentTarget.value)}
              />
            )}
            <Select
              label={t('settings.timezone')}
              data={timezoneOptions}
              value={timezone || null}
              onChange={(value) => setTimezone(value || 'UTC')}
              searchable
              placeholder={t('settings.timezonePlaceholder')}
              nothingFoundMessage={t('common.none')}
            />
          </SimpleGrid>
          <Group gap='xs' wrap='wrap'>
            <Button
              size='xs'
              variant='subtle'
              leftSection={<MapPin size={14} />}
              loading={saveSettings.isPending}
              onClick={() => saveNotificationDetails(DETECTED_TIMEZONE)}
            >
              {t('settings.timezoneDetect')}
            </Button>
            <Text size='xs' c='dimmed' pt={6}>
              {t('settings.timezoneDetected', { zone: DETECTED_TIMEZONE })}
            </Text>
          </Group>
          <Group gap='xs' w='100%'>
            <Button
              variant='light'
              loading={saveSettings.isPending}
              disabled={!notificationDetailsDirty}
              onClick={() => saveNotificationDetails()}
              w={{ base: '100%', xs: 'auto' }}
            >
              {t('common.save')}
            </Button>
          </Group>
        </Stack>
      </Card>

      <Card withBorder p={{ base: 'md', sm: 'lg' }} radius='md'>
        <Stack gap='md'>
          <Group gap='xs'>
            <Shield size={20} />
            <Title order={4}>{t('settings.security')}</Title>
          </Group>
          <form
            onSubmit={(event: FormEvent) => {
              event.preventDefault();
              changePassword.mutate();
            }}
          >
            <SimpleGrid cols={{ base: 1, sm: 2 }} spacing='sm'>
              <PasswordInput
                label={t('settings.currentPassword')}
                required
                autoComplete='current-password'
                value={currentPassword}
                onChange={(event) => setCurrentPassword(event.currentTarget.value)}
              />
              <PasswordInput
                label={t('settings.newPassword')}
                required
                minLength={8}
                autoComplete='new-password'
                value={newPassword}
                onChange={(event) => setNewPassword(event.currentTarget.value)}
              />
            </SimpleGrid>
            <Button
              type='submit'
              mt='md'
              loading={changePassword.isPending}
              disabled={!currentPassword || newPassword.length < 8}
              w={{ base: '100%', xs: 'auto' }}
            >
              {t('settings.changePassword')}
            </Button>
          </form>
        </Stack>
      </Card>

      <Card withBorder p={{ base: 'md', sm: 'lg' }} radius='md'>
        <Stack gap='md'>
          <Group justify='space-between' wrap='wrap' gap='xs'>
            <Group gap='xs'>
              <Bot size={20} />
              <Title order={4}>{t('settings.ai')}</Title>
            </Group>
            {aiSettings.data && (
              <Badge color={aiSettings.data.configured ? 'teal' : 'gray'} variant='light' tt='none'>
                {aiSettings.data.configured ? t('settings.aiConfigured') : t('settings.aiNotConfigured')}
              </Badge>
            )}
          </Group>
          <Stack gap={4}>
            <Text size='sm' c='dimmed'>
              {t('settings.aiHint')}
            </Text>
            <Text size='sm' c='dimmed'>
              {t('settings.aiWebSearchHint')}
            </Text>
            <Text size='xs' c='dimmed'>
              {t('settings.aiVisionHint')}
            </Text>
          </Stack>
          {aiSettings.isLoading && <Loader size='sm' />}
          {aiSettings.data && (
            <>
              {aiSettings.data.source && (
                <Text size='xs' c='dimmed'>
                  {t(`settings.aiSource.${aiSettings.data.source}` as any)}
                </Text>
              )}
              <SimpleGrid cols={{ base: 1, sm: 2 }} spacing='sm'>
                <Select
                  label={t('settings.aiPreset')}
                  data={AI_PRESETS.map((preset) => ({
                    value: preset.id,
                    label: t(`settings.aiPreset.${preset.id}` as any),
                  }))}
                  value={aiPreset}
                  onChange={(value) => {
                    if (!value) return;
                    const preset = AI_PRESETS.find((item) => item.id === value) ?? AI_PRESETS[AI_PRESETS.length - 1];
                    setAiPreset(preset.id);
                    if (preset.id !== 'custom') changeBaseUrl(preset.baseUrl);
                    else {
                      setAiModels([]);
                      setAiTest({ status: 'idle' });
                    }
                  }}
                  allowDeselect={false}
                />
                <TextInput
                  label={t('settings.aiBaseUrl')}
                  value={aiBaseUrl}
                  onChange={(event) => changeBaseUrl(event.currentTarget.value)}
                />
                <Autocomplete
                  label={t('settings.aiModel')}
                  placeholder={t('settings.aiModelPlaceholder')}
                  data={aiModels.slice(0, 100)}
                  value={aiModel}
                  onChange={(value) => {
                    setAiModel(value);
                    setAiTest({ status: 'idle' });
                  }}
                />
                <PasswordInput
                  label={t('settings.aiKey')}
                  placeholder={aiSettings.data.hasKey ? '••••••••' : 'sk-...'}
                  value={aiKey}
                  onChange={(event) => {
                    setAiKey(event.currentTarget.value);
                    setAiTest({ status: 'idle' });
                  }}
                />
              </SimpleGrid>
              {aiSettings.data.hasKey && (
                <Text size='xs' c='dimmed'>
                  {t('settings.aiKeyKeep')}
                </Text>
              )}
              <Text size='xs' c='dimmed'>
                {t('settings.aiModelsHint')}
              </Text>
              {aiTest.status === 'ok' && (
                <Alert color='teal' variant='light'>
                  {t('settings.aiConnected', { count: aiModels.length })}
                </Alert>
              )}
              {aiTest.status === 'error' && (
                <Alert color='red' variant='light' title={t('settings.aiConnectionError')}>
                  {aiTest.message}
                </Alert>
              )}
              <Group gap='xs' w='100%'>
                <Button
                  variant='light'
                  loading={testAiConnection.isPending}
                  disabled={!aiBaseUrl.trim() || (!aiKey.trim() && !aiSettings.data.hasKey)}
                  onClick={() => testAiConnection.mutate()}
                  w={{ base: '100%', xs: 'auto' }}
                >
                  {testAiConnection.isPending ? t('settings.aiTesting') : t('settings.aiTest')}
                </Button>
                <Button
                  loading={saveAi.isPending}
                  disabled={!aiBaseUrl.trim() || !aiModel.trim() || !aiDirty}
                  onClick={() => saveAi.mutate(aiKey.trim() ? aiKey.trim() : undefined)}
                  w={{ base: '100%', xs: 'auto' }}
                >
                  {t('settings.saveAi')}
                </Button>
                {aiSettings.data.hasKey && (
                  <Button
                    variant='subtle'
                    color='red'
                    onClick={() => saveAi.mutate('')}
                    w={{ base: '100%', xs: 'auto' }}
                  >
                    {t('wineDetail.deleteAiNotes')}
                  </Button>
                )}
              </Group>
            </>
          )}
        </Stack>
      </Card>

      {user.role === 'admin' && (
        <Card withBorder p={{ base: 'md', sm: 'lg' }} radius='md'>
          <Stack gap='sm'>
            <Group gap='xs'>
              <Users size={20} />
              <Title order={4}>{t('settings.admin')}</Title>
            </Group>
            <Text size='sm' c='dimmed'>
              {t('settings.usersHint')}
            </Text>
            <Button component={Link as any} to='/admin/users' variant='light' w={{ base: '100%', xs: 'fit-content' }}>
              {t('nav.admin')}
            </Button>
          </Stack>
        </Card>
      )}
    </Stack>
  );
}
