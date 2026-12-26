import { Link } from '@tanstack/react-router';
import { ActionIcon, Button, Group } from '@ui/core';
import type { ReactNode } from 'react';

export interface ActionItem {
  key: string;
  label: string;
  icon: ReactNode;
  onClick?: () => void;
  to?: string;
  params?: Record<string, string>;
  search?: Record<string, unknown>;
  primary?: boolean;
  variant?: 'filled' | 'light' | 'default' | 'subtle' | 'outline';
  color?: string;
  loading?: boolean;
  disabled?: boolean;
}

/**
 * Действия страницы: на мобилке — круглые иконки справа (как в iOS),
 * на десктопе — привычные кнопки с подписью.
 */
export function ActionBar({ items }: { items: ActionItem[] }) {
  if (items.length === 0) return null;

  return (
    <>
      <div className='flex items-center gap-2 sm:hidden'>
        {items.map((item) => (
          <ActionIcon
            key={item.key}
            size='lg'
            variant={item.primary ? 'filled' : 'light'}
            color={item.color}
            aria-label={item.label}
            title={item.label}
            loading={item.loading}
            disabled={item.disabled}
            onClick={item.onClick}
            {...(item.to
              ? {
                  component: Link as any,
                  to: item.to,
                  params: item.params,
                  search: item.search,
                }
              : {})}
          >
            {item.icon}
          </ActionIcon>
        ))}
      </div>
      <Group gap='xs' visibleFrom='sm' wrap='wrap' justify='flex-start'>
        {items.map((item) => (
          <Button
            key={item.key}
            variant={item.variant ?? (item.primary ? 'filled' : 'light')}
            color={item.color}
            leftSection={item.icon}
            loading={item.loading}
            disabled={item.disabled}
            onClick={item.onClick}
            {...(item.to
              ? {
                  component: Link as any,
                  to: item.to,
                  params: item.params,
                  search: item.search,
                }
              : {})}
          >
            {item.label}
          </Button>
        ))}
      </Group>
    </>
  );
}
