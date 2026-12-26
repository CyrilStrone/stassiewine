import { Link, useRouterState } from '@tanstack/react-router';
import { Avatar, Divider, Modal, Stack } from '@ui/core';
import { type ReactNode, useState } from 'react';
import { useI18n } from '../lib/i18n';
import type { MessageKey } from '../lib/messages';
import {
  Archive,
  BookOpen,
  ChevronRight,
  Ellipsis,
  History,
  LayoutDashboard,
  LogOut,
  Map as MapIcon,
  Settings,
  Users,
  Wine,
} from './ui/icon';

interface MobileNavProps {
  isAdmin: boolean;
  email: string;
  themeIcon: ReactNode;
  themeLabel: string;
  onToggleTheme: () => void;
  onLogout: () => void;
}

type PrimaryKey = 'home' | 'wines' | 'shelves' | 'more';

function resolveSection(pathname: string): PrimaryKey {
  if (pathname === '/') return 'home';
  if (pathname === '/wines' || pathname.startsWith('/wines/')) return 'wines';
  if (pathname === '/shelves' || pathname.startsWith('/shelves/')) return 'shelves';
  return 'more';
}

/** Нижняя навигация мобильной версии: 4 основных раздела + шит «Ещё». */
export function MobileNav({ isAdmin, email, themeIcon, themeLabel, onToggleTheme, onLogout }: MobileNavProps) {
  const { t } = useI18n();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const [moreOpen, setMoreOpen] = useState(false);
  const section = resolveSection(pathname);
  const LinkComponent = Link as any;

  const primary = [
    { key: 'home' as const, to: '/', label: t('nav.dashboard'), icon: LayoutDashboard },
    { key: 'wines' as const, to: '/wines', label: t('nav.wines'), icon: Wine },
    { key: 'shelves' as const, to: '/shelves', label: t('nav.shelves'), icon: Archive },
  ];

  const moreItems: Array<{ to: string; label: MessageKey; icon: typeof History }> = [
    { to: '/map', label: 'nav.map', icon: MapIcon },
    { to: '/history', label: 'nav.history', icon: History },
    { to: '/dictionaries', label: 'nav.dictionaries', icon: BookOpen },
    { to: '/settings/appearance', label: 'nav.settings', icon: Settings },
    ...(isAdmin ? [{ to: '/settings/users', label: 'nav.admin' as MessageKey, icon: Users }] : []),
  ];

  const isMoreItemActive = (to: string) => {
    if (to === '/settings/appearance') {
      return pathname !== '/settings/users' && (pathname === '/settings' || pathname.startsWith('/settings/'));
    }
    return pathname === to || pathname.startsWith(`${to}/`);
  };

  return (
    <>
      <nav
        aria-label='StassieWine'
        className='fixed inset-x-0 bottom-0 z-50 px-4 pb-[calc(env(safe-area-inset-bottom)+1.5rem)] sm:hidden'
      >
        <div
          className='relative mx-auto flex w-fit max-w-[calc(100vw-2rem)] items-stretch gap-1 rounded-full border border-[var(--border)] p-1.5 shadow-[0_8px_30px_rgb(0_0_0/0.14)] backdrop-blur-2xl'
          style={{ backgroundColor: 'color-mix(in oklab, var(--surface) 78%, transparent)' }}
        >
          <span
            aria-hidden='true'
            className='pointer-events-none absolute inset-0 rounded-full bg-gradient-to-b from-[color-mix(in_oklab,var(--foreground)_8%,transparent)] to-transparent'
          />
          {primary.map((item) => {
            const Icon = item.icon;
            const active = section === item.key;
            return (
              <LinkComponent
                key={item.key}
                to={item.to}
                preload='render'
                aria-current={active ? 'page' : undefined}
                aria-label={item.label}
                className={`relative flex min-w-[62px] items-center justify-center rounded-full px-2.5 py-3 transition-colors ${
                  active ? 'text-[var(--accent)]' : 'text-[var(--muted)] hover:text-[var(--foreground)]'
                }`}
              >
                {active && (
                  <span
                    aria-hidden='true'
                    className='absolute inset-0 rounded-full bg-[var(--accent-soft)] ring-1 ring-[var(--accent)]/15'
                  />
                )}
                <Icon className='relative' size={26} strokeWidth={active ? 2.4 : 2} />
              </LinkComponent>
            );
          })}
          <button
            type='button'
            aria-haspopup='dialog'
            aria-expanded={moreOpen}
            aria-label={t('nav.more')}
            onClick={() => setMoreOpen(true)}
            className={`relative flex cursor-pointer min-w-[62px] items-center justify-center rounded-full px-2.5 py-3 transition-colors ${
              section === 'more' || moreOpen
                ? 'text-[var(--accent)]'
                : 'text-[var(--muted)] hover:text-[var(--foreground)]'
            }`}
          >
            {(section === 'more' || moreOpen) && (
              <span
                aria-hidden='true'
                className='absolute inset-0 rounded-full bg-[var(--accent-soft)] ring-1 ring-[var(--accent)]/15'
              />
            )}
            <Ellipsis className='relative' size={26} strokeWidth={section === 'more' || moreOpen ? 2.4 : 2} />
          </button>
        </div>
      </nav>

      <Modal opened={moreOpen} onClose={() => setMoreOpen(false)} title={t('nav.more')} size='sm'>
        <Stack gap='xs'>
          <div className='mb-1 flex items-center gap-3 px-1'>
            <Avatar size='sm' radius='xl'>
              {email.slice(0, 2).toUpperCase()}
            </Avatar>
            <span className='min-w-0 flex-1 truncate text-sm font-medium text-[var(--foreground)]'>{email}</span>
          </div>

          {moreItems.map((item) => {
            const Icon = item.icon;
            const active = isMoreItemActive(item.to);
            return (
              <LinkComponent
                key={item.to}
                to={item.to}
                preload='render'
                onClick={() => setMoreOpen(false)}
                className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left text-sm font-medium transition ${
                  active
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-soft-foreground)]'
                    : 'border-[var(--border)] bg-[var(--surface)] text-[var(--foreground)] hover:border-[var(--accent)] hover:bg-[var(--accent-soft)]'
                }`}
              >
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                    active ? 'bg-[var(--surface)] text-[var(--accent)]' : 'bg-[var(--accent-soft)] text-[var(--accent)]'
                  }`}
                >
                  <Icon size={18} />
                </span>
                <span className='min-w-0 flex-1'>{t(item.label)}</span>
                <ChevronRight size={16} className='shrink-0 text-[var(--muted)]' />
              </LinkComponent>
            );
          })}

          <Divider />

          <button
            type='button'
            onClick={onToggleTheme}
            className='flex w-full cursor-pointer items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-left text-sm font-medium text-[var(--foreground)] transition hover:border-[var(--accent)] hover:bg-[var(--accent-soft)]'
          >
            <span className='flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]'>
              {themeIcon}
            </span>
            <span className='min-w-0 flex-1'>
              {t('settings.theme')}: {themeLabel}
            </span>
            <ChevronRight size={16} className='shrink-0 text-[var(--muted)]' />
          </button>

          <button
            type='button'
            onClick={() => {
              setMoreOpen(false);
              onLogout();
            }}
            className='flex w-full cursor-pointer items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-left text-sm font-medium text-[var(--danger)] transition hover:border-[var(--danger)] hover:bg-[var(--danger-soft)]'
          >
            <span className='flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--danger-soft)] text-[var(--danger)]'>
              <LogOut size={18} />
            </span>
            <span className='min-w-0 flex-1'>{t('common.logout')}</span>
          </button>
        </Stack>
      </Modal>
    </>
  );
}
