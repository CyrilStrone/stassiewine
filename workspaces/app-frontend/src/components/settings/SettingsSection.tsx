import { Card, Group, Stack, Text, Title } from '@mantine/core';
import type { ReactNode } from 'react';

interface SettingsSectionProps {
  icon: ReactNode;
  title: string;
  description?: string;
  badge?: ReactNode;
  children: ReactNode;
}

export function SettingsSection({ icon, title, description, badge, children }: SettingsSectionProps) {
  return (
    <Card withBorder p={{ base: 'md', sm: 'lg' }} radius='md'>
      <Stack gap='md'>
        <Stack gap={4}>
          <Group justify='space-between' wrap='wrap' gap='xs'>
            <Group gap='xs'>
              {icon}
              <Title order={4}>{title}</Title>
            </Group>
            {badge}
          </Group>
          {description && (
            <Text size='xs' c='dimmed'>
              {description}
            </Text>
          )}
        </Stack>
        {children}
      </Stack>
    </Card>
  );
}
