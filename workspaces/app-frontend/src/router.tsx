import { createRouter } from '@tanstack/react-router';
import { useI18n } from './lib/i18n';
import { routeTree } from './routeTree.gen';

function RouteError({ error }: { error: unknown }) {
  const { t } = useI18n();
  return (
    <div style={{ padding: 24 }}>
      <h2>{t('errors.generic')}</h2>
      <pre style={{ whiteSpace: 'pre-wrap' }}>{error instanceof Error ? error.message : String(error)}</pre>
    </div>
  );
}

export const router = createRouter({
  routeTree,
  defaultPreload: 'intent',
  defaultErrorComponent: RouteError,
});

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}
