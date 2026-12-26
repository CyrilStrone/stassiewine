import { cn, Group, Loader, Paper, Stack, Text, Title } from '@ui/core';
import type { ReactNode } from 'react';

interface StateViewProps {
  icon: ReactNode;
  title: string;
  description?: string;
  actions?: ReactNode;
  loading?: boolean;
  compact?: boolean;
  contained?: boolean;
  className?: string;
  minHeight?: number | string;
}

/**
 * Единый экран для загрузки и пустого состояния: одна и та же геометрия,
 * меняются только иконка/спиннер, текст и действия — вёрстка не прыгает.
 */
export function StateView({
  icon,
  title,
  description,
  actions,
  loading = false,
  compact = false,
  contained = true,
  className,
  minHeight,
}: StateViewProps) {
  const content = (
    <Stack align='center' gap='sm' className='w-full max-w-[460px]'>
      <span
        className={cn(
          'flex shrink-0 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)]',
          compact ? 'h-11 w-11' : 'h-14 w-14',
        )}
      >
        {loading ? <Loader size={compact ? 'sm' : 'md'} /> : icon}
      </span>
      <Title order={compact ? 5 : 4} ta='center'>
        {title}
      </Title>
      {description && (
        <Text c='dimmed' ta='center' size='sm' lh={1.5}>
          {description}
        </Text>
      )}
      {actions && (
        <Group justify='center' gap='xs' mt='xs'>
          {actions}
        </Group>
      )}
    </Stack>
  );

  const style = { minHeight: minHeight ?? (compact ? 140 : 240) };

  if (!contained) {
    return (
      <div className={cn('flex w-full items-center justify-center px-4 py-6', className)} style={style}>
        {content}
      </div>
    );
  }

  return (
    <Paper
      withBorder
      p={compact ? 'md' : 'xl'}
      radius='md'
      className={cn('flex w-full items-center justify-center', className)}
      style={style}
    >
      {content}
    </Paper>
  );
}
