import { Stack } from '@mantine/core';
import { createFileRoute } from '@tanstack/react-router';
import { PageHeader } from '../components/PageHeader';
import { AiSettings } from '../components/settings/AiSettings';
import { AppearanceSettings } from '../components/settings/AppearanceSettings';
import { NotificationSettings } from '../components/settings/NotificationSettings';
import { SecuritySettings } from '../components/settings/SecuritySettings';
import { useI18n } from '../lib/i18n';

export const Route = createFileRoute('/_app/settings')({
  component: SettingsPage,
});

function SettingsPage() {
  const { t } = useI18n();
  return (
    <Stack gap='lg' maw={920} w='100%'>
      <PageHeader title={t('settings.title')} />
      <AppearanceSettings />
      <NotificationSettings />
      <AiSettings />
      <SecuritySettings />
    </Stack>
  );
}
