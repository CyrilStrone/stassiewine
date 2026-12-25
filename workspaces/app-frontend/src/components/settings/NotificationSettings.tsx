import { Alert, Badge, Button, Group, SimpleGrid, Switch, TextInput } from '@mantine/core';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';
import { get, post } from '../../lib/api';
import { useI18n } from '../../lib/i18n';
import {
  disablePush,
  enablePush,
  getPushSupport,
  type PushClientState,
  PushError,
  type PushErrorCode,
  type PushStatusResponse,
  readPushState,
} from '../../lib/push';
import { showError, showSuccess } from '../../lib/ui';
import { Bell } from '../ui/icon';
import { SearchSelect } from './SearchSelect';
import { SettingsSection } from './SettingsSection';
import { DETECTED_TIMEZONE, TIMEZONE_OPTIONS, timezoneLocalName } from './timezones';
import { useSettings } from './useSettings';

export function NotificationSettings() {
  const { t, locale } = useI18n();
  const { user, apply, applyAsync } = useSettings();
  const queryClient = useQueryClient();

  const [notifyEmail, setNotifyEmail] = useState(user.notifyEmail ?? '');
  useEffect(() => {
    setNotifyEmail(user.notifyEmail ?? '');
  }, [user.notifyEmail]);

  const commitEmail = () => {
    const next = notifyEmail.trim() || null;
    if (next !== (user.notifyEmail ?? null)) apply({ notifyEmail: next });
  };

  const timezoneOptions = useMemo(() => {
    const base = TIMEZONE_OPTIONS.some((option) => option.value === user.timezone)
      ? TIMEZONE_OPTIONS
      : [{ value: user.timezone, label: user.timezone }, ...TIMEZONE_OPTIONS];
    return base.map((option) => ({
      ...option,
      keywords: timezoneLocalName(option.value, locale),
    }));
  }, [user.timezone, locale]);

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

  return (
    <SettingsSection icon={<Bell size={20} />} title={t('settings.notifications')}>
      <Switch
        label={t('settings.remindersEnabled')}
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

      <SimpleGrid cols={{ base: 1, sm: 2 }} spacing='sm' style={{ alignItems: 'start' }}>
        {emailConfigured && (
          <TextInput
            label={t('settings.notifyEmail')}
            type='email'
            value={notifyEmail}
            onChange={(event) => setNotifyEmail(event.currentTarget.value)}
            onBlur={commitEmail}
            onKeyDown={(event) => {
              if (event.key === 'Enter') commitEmail();
            }}
          />
        )}
        <SearchSelect
          label={t('settings.timezone')}
          options={timezoneOptions}
          value={user.timezone}
          placeholder={t('settings.timezonePlaceholder')}
          searchPlaceholder={t('settings.timezonePlaceholder')}
          nothingFoundMessage={t('common.none')}
          onChange={(next) => {
            if (next !== user.timezone) apply({ timezone: next });
          }}
          renderOptionRight={(option) =>
            option.value === DETECTED_TIMEZONE ? (
              <Badge size='xs' variant='light' tt='none'>
                {t('settings.timezoneAuto')}
              </Badge>
            ) : null
          }
        />
      </SimpleGrid>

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
    </SettingsSection>
  );
}
