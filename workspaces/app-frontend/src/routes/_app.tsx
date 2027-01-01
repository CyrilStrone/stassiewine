import { createFileRoute, Navigate, Outlet } from '@tanstack/react-router';
import { Loader } from '@ui/core';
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
      <div className='flex min-h-dvh items-center justify-center'>
        <Loader size='lg' aria-label={t('common.loading')} className='text-[var(--accent)]' />
      </div>
    );
  }
  if (!me.data) return <Navigate to='/login' replace />;
  return (
    <AppLayout user={me.data}>
      <Outlet />
    </AppLayout>
  );
}
