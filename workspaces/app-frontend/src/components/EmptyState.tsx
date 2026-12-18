import { Group, Paper, Stack, Text, ThemeIcon, Title } from '@mantine/core';
import type { ReactNode } from 'react';

interface EmptyStateProps {
  icon: ReactNode;
  title: string;
  description?: string;
  actions?: ReactNode;
}

/** Единое пустое состояние: иконка, заголовок, пояснение и действия. */
export function EmptyState({ icon, title, description, actions }: EmptyStateProps) {
  return (
    <Paper withBorder p={{ base: 'lg', sm: 'xl' }} radius='md'>
      <Stack align='center' gap='sm'>
        <ThemeIcon size={52} variant='light' radius='xl'>
          {icon}
        </ThemeIcon>
        <Title order={4} ta='center'>
          {title}
        </Title>
        {description && (
          <Text c='dimmed' ta='center' maw={460} size='sm'>
            {description}
          </Text>
        )}
        {actions && <Group justify='center'>{actions}</Group>}
      </Stack>
    </Paper>
  );
}
