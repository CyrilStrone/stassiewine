import { Group, Stack, Text, Title } from '@ui/core';
import type { ReactNode } from 'react';
import { ActionBar, type ActionItem } from './ActionBar';
import { BackButton } from './BackButton';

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
      {back && <BackButton to={back.to} label={back.label} params={back.params} search={back.search} />}
      <div className='flex w-full flex-wrap items-start justify-between gap-x-4 gap-y-3'>
        <Stack gap={4} className='min-w-0 flex-1 basis-0 lg:basis-[220px]'>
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
        {actions && actions.length > 0 && (
          <div className='ml-auto flex max-w-full shrink-0 sm:order-last sm:ml-0 sm:w-full sm:justify-start lg:ml-auto lg:w-auto'>
            <ActionBar items={actions} />
          </div>
        )}
      </div>
    </Stack>
  );
}
