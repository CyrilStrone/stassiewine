import '@mantine/core/styles.css';
import '@mantine/dates/styles.css';
import '@mantine/notifications/styles.css';
import './styles.css';
import { localStorageColorSchemeManager, MantineProvider, useMantineColorScheme } from '@mantine/core';
import { ModalsProvider } from '@mantine/modals';
import { Notifications } from '@mantine/notifications';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider } from '@tanstack/react-router';
import { type ReactNode, useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { installStaleChunkReload } from './lib/chunkReload';
import { I18nProvider, useI18n } from './lib/i18n';
import { ensureServiceWorker, getPushSupport } from './lib/push';
import { type CachedAppearance, readCachedAppearance, useMe, writeCachedAppearance } from './lib/queries';
import { createAppTheme } from './lib/theme';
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

const colorSchemeManager = localStorageColorSchemeManager({ key: 'sw-color-scheme' });

function ThemeSync({ appearance, children }: { appearance: CachedAppearance; children: ReactNode }) {
  const { setColorScheme } = useMantineColorScheme();
  useEffect(() => {
    setColorScheme(appearance.theme);
  }, [appearance.theme, setColorScheme]);
  return <>{children}</>;
}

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

  const theme = useMemo(
    () => createAppTheme(appearance.primaryColor, appearance.themePreset),
    [appearance.primaryColor, appearance.themePreset],
  );

  return (
    <MantineProvider
      theme={theme}
      defaultColorScheme='auto'
      colorSchemeManager={colorSchemeManager}
      forceColorScheme={appearance.theme === 'auto' ? undefined : appearance.theme}
    >
      <ThemeSync appearance={appearance}>
        <Notifications position='top-right' />
        <ModalsProvider>
          <RouterProvider router={router} />
        </ModalsProvider>
      </ThemeSync>
    </MantineProvider>
  );
}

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
