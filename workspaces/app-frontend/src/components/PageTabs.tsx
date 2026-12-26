import { cn } from '@ui/core';
import { Fragment, type ReactNode, useEffect, useRef } from 'react';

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

/** Горизонтальные табы подразделов страницы в виде единой группы-пилюли. */
export function PageTabs({ tabs, value, onChange, className }: PageTabsProps) {
  const listRef = useRef<HTMLDivElement>(null);
  const activeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const list = listRef.current;
    const button = activeRef.current;
    if (!list || !button) return;
    const listRect = list.getBoundingClientRect();
    const buttonRect = button.getBoundingClientRect();
    const target = list.scrollLeft + (buttonRect.left - listRect.left) - (listRect.width - buttonRect.width) / 2;
    list.scrollTo({ left: Math.max(0, target), behavior: 'smooth' });
  }, [value]);

  return (
    <div
      ref={listRef}
      role='tablist'
      className={cn(
        'hide-scrollbar relative inline-flex h-10 w-fit max-w-full items-center overflow-x-auto rounded-full bg-[var(--default)] p-1 text-[var(--muted)]',
        className,
      )}
    >
      {tabs.map((tab, index) => {
        const active = tab.key === value;
        return (
          <Fragment key={tab.key}>
            {index > 0 && <span aria-hidden='true' className='mx-0.5 h-4 w-px shrink-0 bg-[var(--border)]' />}
            <button
              ref={active ? activeRef : undefined}
              type='button'
              role='tab'
              aria-selected={active}
              onClick={() => onChange(tab.key)}
              className={cn(
                'inline-flex h-8 shrink-0 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-3.5 text-sm font-medium transition-colors',
                active
                  ? 'bg-[var(--accent)] text-[var(--accent-foreground)] shadow-sm'
                  : 'hover:bg-[var(--surface)]/60 hover:text-[var(--foreground)]',
              )}
            >
              {tab.icon}
              {tab.label}
            </button>
          </Fragment>
        );
      })}
    </div>
  );
}
