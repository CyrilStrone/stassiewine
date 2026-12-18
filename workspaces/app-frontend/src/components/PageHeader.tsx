import { Button, Group, Stack, Text, Title } from '@mantine/core';
import { Link } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { ActionBar, type ActionItem } from './ActionBar';
import { ArrowLeft } from './ui/icon';

interface PageHeaderProps {
  title: string;
  description?: ReactNode;
  badge?: ReactNode;
  back?: {
    to: string;
    label: string;
    params?: Record<string, string>;
    search?: Record<string, unknown>;
  };
  actions?: ActionItem[];
}

/** Единая шапка страницы: заголовок, описание, кнопка «Назад» и адаптивная панель действий. */
export function PageHeader({ title, description, badge, back, actions }: PageHeaderProps) {
  return (
    <Stack gap='xs' w='100%'>
      {back && (
        <Button
          component={Link as any}
          to={back.to}
          params={back.params}
          search={back.search}
          variant='subtle'
          size='xs'
          w='fit-content'
          px={0}
          leftSection={<ArrowLeft size={14} />}
        >
          {back.label}
        </Button>
      )}
      <Group justify='space-between' align='flex-start' gap='md' wrap='wrap' w='100%'>
        <Stack gap={4} style={{ flex: '1 1 240px', minWidth: 0 }}>
          <Group gap='xs' wrap='wrap' align='center'>
            <Title order={2} fz={{ base: 26, sm: 32 }} lh={1.15} style={{ overflowWrap: 'anywhere' }}>
              {title}
            </Title>
            {badge}
          </Group>
          {description && (
            <Text c='dimmed' size='sm' lh={1.45}>
              {description}
            </Text>
          )}
        </Stack>
        {actions && actions.length > 0 && <ActionBar items={actions} />}
      </Group>
    </Stack>
  );
}
