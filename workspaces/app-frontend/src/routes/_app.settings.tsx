import { createFileRoute } from '@tanstack/react-router';
import { Stack } from '@ui/core';
import { useState } from 'react';
import { PageHeader } from '../components/PageHeader';
import { PageTabs } from '../components/PageTabs';
import { AiSettings } from '../components/settings/AiSettings';
import { AppearanceSettings } from '../components/settings/AppearanceSettings';
import { NotificationSettings } from '../components/settings/NotificationSettings';
import { SecuritySettings } from '../components/settings/SecuritySettings';
import { Bell, Bot, Palette, Shield } from '../components/ui/icon';
import { useI18n } from '../lib/i18n';

export const Route = createFileRoute('/_app/settings')({
  component: SettingsPage,
});

type SettingsTab = 'appearance' | 'notifications' | 'ai' | 'security';

function SettingsPage() {
  const { t } = useI18n();
  const [tab, setTab] = useState<SettingsTab>('appearance');

  const tabs = [
    { key: 'appearance', label: t('settings.preferences'), icon: <Palette size={15} /> },
    { key: 'notifications', label: t('settings.notifications'), icon: <Bell size={15} /> },
    { key: 'ai', label: t('settings.ai'), icon: <Bot size={15} /> },
    { key: 'security', label: t('settings.security'), icon: <Shield size={15} /> },
  ];

  return (
    <Stack gap='lg' maw={920} w='100%'>
      <PageHeader title={t('settings.title')} />
      <PageTabs tabs={tabs} value={tab} onChange={(value) => setTab(value as SettingsTab)} />
      {tab === 'appearance' && <AppearanceSettings />}
      {tab === 'notifications' && <NotificationSettings />}
      {tab === 'ai' && <AiSettings />}
      {tab === 'security' && <SecuritySettings />}
    </Stack>
  );
}
