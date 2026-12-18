import { Center, Loader, Stack, Text } from '@mantine/core';
import { createFileRoute, Navigate, Outlet } from '@tanstack/react-router';
import { AppLayout } from '../components/AppLayout';
import { useI18n } from '../lib/i18n';
import { useMe } from '../lib/queries';

export const Route = createFileRoute('/_app')({
  component: AuthLayout,
});

function AuthLayout() {
  const me = useMe();
  const { t } = useI18n();
  if (me.isLoading) {
    return (
      <Center mih='100vh'>
        <Stack align='center' gap='sm'>
          <Loader />
          <Text c='dimmed'>{t('common.loading')}</Text>
        </Stack>
      </Center>
    );
  }
  if (!me.data) return <Navigate to='/login' replace />;
  return (
    <AppLayout user={me.data}>
      <Outlet />
    </AppLayout>
  );
}
