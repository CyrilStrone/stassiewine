import { Button, Center, Stack, Text, Title } from '@mantine/core';
import { Link } from '@tanstack/react-router';
import { useI18n } from '../lib/i18n';

export function NotFoundPage() {
  const { t } = useI18n();
  return (
    <Center mih='60vh' p='xl'>
      <Stack align='center' gap='sm'>
        <Title order={2}>{t('notFound.title')}</Title>
        <Text c='dimmed'>404</Text>
        <Button component={Link as any} to='/'>
          {t('notFound.goHome')}
        </Button>
      </Stack>
    </Center>
  );
}
