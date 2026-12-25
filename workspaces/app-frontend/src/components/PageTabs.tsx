import { cn } from '@ui/core';
import type { ReactNode } from 'react';

export interface PageTabItem {
  key: string;
  label: string;
  icon?: ReactNode;
}

interface PageTabsProps {
  tabs: PageTabItem[];
  value: string;
  onChange: (key: string) => void;
  className?: string;
}

/** Горизонтальные табы подразделов страницы: на мобилке скроллятся свайпом. */
export function PageTabs({ tabs, value, onChange, className }: PageTabsProps) {
  return (
    <div role='tablist' className={cn('hide-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 py-0.5', className)}>
      {tabs.map((tab) => {
        const active = tab.key === value;
        return (
          <button
            key={tab.key}
            type='button'
            role='tab'
            aria-selected={active}
            onClick={() => onChange(tab.key)}
            className={cn(
              'inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-2 text-sm font-medium transition',
              active
                ? 'border-transparent bg-[var(--accent)] text-[var(--accent-foreground)] shadow-sm'
                : 'border-[var(--border)] bg-[var(--surface)] text-[var(--foreground)] hover:border-[var(--accent)] hover:text-[var(--accent)]',
            )}
          >
            {tab.icon}
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}
