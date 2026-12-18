import { Button, Center, Loader, Stack, Text, Title } from '@mantine/core';
import { createRouter } from '@tanstack/react-router';
import { useEffect } from 'react';
import { isStaleChunkError, reloadForStaleChunk, reloadPage } from './lib/chunkReload';
import { useI18n } from './lib/i18n';
import { routeTree } from './routeTree.gen';

function RoutePending() {
  const { t } = useI18n();
  return (
    <Center mih='50vh' p='xl'>
      <Stack align='center' gap='sm'>
        <Loader />
        <Text c='dimmed' size='sm'>
          {t('common.loading')}
        </Text>
      </Stack>
    </Center>
  );
}

function RouteError({ error }: { error: unknown }) {
  const { t } = useI18n();
  const staleChunk = isStaleChunkError(error);

  useEffect(() => {
    if (staleChunk) {
      reloadForStaleChunk();
    } else {
      console.error(error);
    }
  }, [error, staleChunk]);

  return (
    <Center mih='60vh' p='xl'>
      <Stack align='center' gap='sm' maw={460}>
        <Title order={2} ta='center'>
          {staleChunk ? t('errors.staleVersion') : t('errors.generic')}
        </Title>
        <Text c='dimmed' ta='center'>
          {staleChunk ? t('errors.staleVersionHint') : t('errors.genericHint')}
        </Text>
        <Button variant='light' onClick={reloadPage}>
          {t('errors.reload')}
        </Button>
      </Stack>
    </Center>
  );
}

export const router = createRouter({
  routeTree,
  defaultPreload: 'intent',
  defaultPreloadDelay: 0,
  defaultPendingComponent: RoutePending,
  defaultPendingMs: 0,
  defaultPendingMinMs: 0,
  defaultErrorComponent: RouteError,
});

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}
