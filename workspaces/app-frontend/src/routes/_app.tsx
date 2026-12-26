import { createFileRoute, Navigate, Outlet } from '@tanstack/react-router';
import { AppLayout } from '../components/AppLayout';
import { StateView } from '../components/StateView';
import { Wine } from '../components/ui/icon';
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
      <div className='flex min-h-screen items-center justify-center p-4'>
        <StateView loading icon={<Wine size={26} />} title={t('common.loading')} className='max-w-sm' />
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
