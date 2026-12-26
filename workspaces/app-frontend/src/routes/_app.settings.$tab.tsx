import { createFileRoute, notFound, useNavigate } from '@tanstack/react-router';
import { Stack } from '@ui/core';
import { PageHeader } from '../components/PageHeader';
import { PageTabs } from '../components/PageTabs';
import { AiSettings } from '../components/settings/AiSettings';
import { AppearanceSettings } from '../components/settings/AppearanceSettings';
import { NotificationSettings } from '../components/settings/NotificationSettings';
import { SecuritySettings } from '../components/settings/SecuritySettings';
import { Bell, Bot, Palette, Shield } from '../components/ui/icon';
import { useI18n } from '../lib/i18n';

const SETTINGS_TABS = ['appearance', 'notifications', 'ai', 'security'] as const;
type SettingsTab = (typeof SETTINGS_TABS)[number];

export const Route = createFileRoute('/_app/settings/$tab')({
  beforeLoad: ({ params }) => {
    if (!SETTINGS_TABS.includes(params.tab as SettingsTab)) throw notFound();
  },
  component: SettingsPage,
});

function SettingsPage() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const { tab: tabParam } = Route.useParams();
  const tab = tabParam as SettingsTab;

  const tabs = [
    { key: 'appearance', label: t('settings.preferences'), icon: <Palette size={15} /> },
    { key: 'notifications', label: t('settings.notifications'), icon: <Bell size={15} /> },
    { key: 'ai', label: t('settings.ai'), icon: <Bot size={15} /> },
    { key: 'security', label: t('settings.security'), icon: <Shield size={15} /> },
  ];

  return (
    <Stack gap='lg' w='100%'>
      <PageHeader title={t('settings.title')} />
      <PageTabs
        tabs={tabs}
        value={tab}
        onChange={(value) => void navigate({ to: '/settings/$tab', params: { tab: value as SettingsTab } })}
      />
      {tab === 'appearance' && <AppearanceSettings />}
      {tab === 'notifications' && <NotificationSettings />}
      {tab === 'ai' && <AiSettings />}
      {tab === 'security' && <SecuritySettings />}
    </Stack>
  );
}
