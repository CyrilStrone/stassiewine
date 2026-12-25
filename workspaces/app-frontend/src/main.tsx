import './styles.css';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider } from '@tanstack/react-router';
import { ModalsProvider } from '@ui/modals';
import { Notifications } from '@ui/notifications';
import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { installStaleChunkReload } from './lib/chunkReload';
import { I18nProvider, useI18n } from './lib/i18n';
import { ensureServiceWorker, getPushSupport } from './lib/push';
import { type CachedAppearance, readCachedAppearance, useMe, writeCachedAppearance } from './lib/queries';
import { applyAppearance, watchAppearanceTheme } from './lib/theme';
import { router } from './router';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 15_000,
      refetchOnWindowFocus: false,
    },
  },
});

function AppProviders() {
  const me = useMe();
  const { setLocale } = useI18n();
  const [appearance, setAppearance] = useState<CachedAppearance>(readCachedAppearance);

  useEffect(() => {
    if (!me.data) return;
    const next: CachedAppearance = {
      theme: me.data.theme,
      primaryColor: me.data.primaryColor,
      themePreset: me.data.themePreset,
      currency: me.data.currency,
      gridColumns: me.data.gridColumns,
      compactList: me.data.compactList,
    };
    setAppearance(next);
    writeCachedAppearance(me.data);
    setLocale(me.data.locale);
  }, [me.data, setLocale]);

  useEffect(() => {
    applyAppearance(appearance);
    return watchAppearanceTheme(appearance.theme, () => applyAppearance(appearance));
  }, [appearance]);

  return (
    <ModalsProvider>
      <Notifications position='top-right' />
      <RouterProvider router={router} />
    </ModalsProvider>
  );
}

applyAppearance(readCachedAppearance());
installStaleChunkReload();
if (getPushSupport().supported) {
  void ensureServiceWorker().catch(() => undefined);
}

createRoot(document.getElementById('root')!).render(
  <QueryClientProvider client={queryClient}>
    <I18nProvider>
      <AppProviders />
    </I18nProvider>
  </QueryClientProvider>,
);
