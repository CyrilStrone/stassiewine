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

type PrimaryKey = 'home' | 'wines' | 'shelves' | 'map' | 'more';

function resolveSection(pathname: string): PrimaryKey {
  if (pathname === '/' || pathname.startsWith('/scan')) return 'home';
  if (pathname === '/wines' || pathname.startsWith('/wines/') || pathname.startsWith('/import')) return 'wines';
  if (pathname === '/shelves' || pathname.startsWith('/shelves/')) return 'shelves';
  if (pathname === '/map') return 'map';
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
    { key: 'map' as const, to: '/map', label: t('nav.map'), icon: MapIcon },
  ];

  const moreItems: Array<{ to: string; label: MessageKey; icon: typeof History }> = [
    { to: '/history', label: 'nav.history', icon: History },
    { to: '/dictionaries', label: 'nav.dictionaries', icon: BookOpen },
    { to: '/settings', label: 'nav.settings', icon: Settings },
    ...(isAdmin ? [{ to: '/admin/users', label: 'nav.admin' as MessageKey, icon: Users }] : []),
  ];

  const isMoreItemActive = (to: string) => pathname === to || pathname.startsWith(`${to}/`);

  return (
    <>
      <nav
        aria-label='StassieWine'
        className='fixed inset-x-0 bottom-0 z-50 border-t border-[var(--border)] bg-[var(--surface)]/95 backdrop-blur sm:hidden'
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        <div className='grid h-[60px] grid-cols-5'>
          {primary.map((item) => {
            const Icon = item.icon;
            const active = section === item.key;
            return (
              <LinkComponent
                key={item.key}
                to={item.to}
                preload='render'
                aria-current={active ? 'page' : undefined}
                className={`flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition ${
                  active ? 'text-[var(--accent)]' : 'text-[var(--muted)]'
                }`}
              >
                <span
                  className={`flex h-7 w-12 items-center justify-center rounded-full transition ${
                    active ? 'bg-[var(--accent-soft)]' : ''
                  }`}
                >
                  <Icon size={20} />
                </span>
                <span className='leading-none'>{item.label}</span>
              </LinkComponent>
            );
          })}
          <button
            type='button'
            aria-haspopup='dialog'
            aria-expanded={moreOpen}
            onClick={() => setMoreOpen(true)}
            className={`flex cursor-pointer flex-col items-center justify-center gap-1 text-[11px] font-medium transition ${
              section === 'more' || moreOpen ? 'text-[var(--accent)]' : 'text-[var(--muted)]'
            }`}
          >
            <span
              className={`flex h-7 w-12 items-center justify-center rounded-full transition ${
                section === 'more' || moreOpen ? 'bg-[var(--accent-soft)]' : ''
              }`}
            >
              <Ellipsis size={20} />
            </span>
            <span className='leading-none'>{t('nav.more')}</span>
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
