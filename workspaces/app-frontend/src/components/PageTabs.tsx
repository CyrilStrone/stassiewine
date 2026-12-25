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
    <div
      role='tablist'
      className={cn(
        'hide-scrollbar inline-flex h-9 w-fit max-w-full items-center justify-start gap-0.5 overflow-x-auto rounded-lg bg-[var(--default)] p-[3px] text-[var(--muted)]',
        className,
      )}
    >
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
              'inline-flex h-[calc(100%-1px)] shrink-0 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-md border border-transparent px-2.5 py-1 text-sm font-medium transition-[color,box-shadow]',
              active ? 'bg-[var(--surface)] text-[var(--foreground)] shadow-sm' : 'hover:text-[var(--foreground)]',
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
