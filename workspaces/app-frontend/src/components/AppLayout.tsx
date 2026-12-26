import { Dropdown, Label, Separator } from '@heroui/react';
import type { ThemeMode } from '@stassiewine/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useRouterState } from '@tanstack/react-router';
import { ActionIcon, AppShell, Avatar, NavLink, ScrollArea, Title, Tooltip } from '@ui/core';
import type { ReactNode } from 'react';
import { post, put } from '../lib/api';
import { useI18n } from '../lib/i18n';
import type { MessageKey } from '../lib/messages';
import { ME_QUERY_KEY, writeCachedAppearance } from '../lib/queries';
import type { User } from '../lib/types';
import { showError } from '../lib/ui';
import { MobileNav } from './MobileNav';
import { PageTransition } from './PageTransition';
import {
  Archive,
  BookOpen,
  History,
  LayoutDashboard,
  LogOut,
  Map as MapIcon,
  Monitor,
  Moon,
  Settings,
  Sun,
  Users,
  Wine,
} from './ui/icon';

interface NavItem {
  to: string;
  label: MessageKey;
  icon: typeof LayoutDashboard;
  exact?: boolean;
}

const BASE_NAV: NavItem[] = [
  { to: '/', label: 'nav.dashboard', icon: LayoutDashboard, exact: true },
  { to: '/wines', label: 'nav.wines', icon: Wine },
  { to: '/shelves', label: 'nav.shelves', icon: Archive },
  { to: '/map', label: 'nav.map', icon: MapIcon },
  { to: '/history', label: 'nav.history', icon: History },
  { to: '/dictionaries', label: 'nav.dictionaries', icon: BookOpen },
  { to: '/settings/appearance', label: 'nav.settings', icon: Settings },
];

export function AppLayout({ user, children }: { user: User; children: ReactNode }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const nextTheme: Record<ThemeMode, ThemeMode> = { auto: 'light', light: 'dark', dark: 'auto' };
  const themeLabel = t(`settings.theme.${user.theme}` as MessageKey);
  const themeIcon =
    user.theme === 'light' ? <Sun size={18} /> : user.theme === 'dark' ? <Moon size={18} /> : <Monitor size={18} />;

  const logout = useMutation({
    mutationFn: () => post('/api/auth/logout'),
    onSuccess: async () => {
      queryClient.setQueryData(ME_QUERY_KEY, null);
      await navigate({ to: '/login' });
    },
    onError: (error) => showError(error, t('errors.generic')),
  });

  const toggleTheme = useMutation({
    mutationFn: (nextTheme: ThemeMode) =>
      put<{ user: User }>('/api/settings', {
        locale: user.locale,
        currency: user.currency,
        gridColumns: user.gridColumns,
        compactList: user.compactList,
        theme: nextTheme,
        primaryColor: user.primaryColor,
        themePreset: user.themePreset,
        remindersEnabled: user.remindersEnabled,
        notifyEmail: user.notifyEmail,
        timezone: user.timezone,
      }),
    onMutate: (nextTheme) => {
      const previous = queryClient.getQueryData<User | null>(ME_QUERY_KEY) ?? user;
      const optimistic = { ...previous, theme: nextTheme };
      queryClient.setQueryData(ME_QUERY_KEY, optimistic);
      writeCachedAppearance(optimistic);
      return { previous };
    },
    onSuccess: (result) => {
      queryClient.setQueryData(ME_QUERY_KEY, result.user);
      writeCachedAppearance(result.user);
    },
    onError: (error, _nextTheme, context) => {
      if (context?.previous) {
        queryClient.setQueryData(ME_QUERY_KEY, context.previous);
        writeCachedAppearance(context.previous);
      }
      showError(error, t('errors.generic'));
    },
  });

  const navItems =
    user.role === 'admin'
      ? [...BASE_NAV, { to: '/settings/users', label: 'nav.admin' as MessageKey, icon: Users }]
      : BASE_NAV;

  const isActive = (item: NavItem) => {
    if (item.to === '/settings/appearance') {
      return pathname !== '/settings/users' && (pathname === '/settings' || pathname.startsWith('/settings/'));
    }
    if (item.exact) return pathname === item.to || pathname === '/';
    return pathname === item.to || pathname.startsWith(`${item.to}/`);
  };

  const LinkComponent = Link as any;

  return (
    <AppShell navbar={{ width: 250, breakpoint: 'sm' }} padding='md'>
      <AppShell.Navbar p='sm'>
        <div className='flex h-full min-h-0 flex-col gap-3'>
          <LinkComponent
            to='/'
            preload='render'
            className='flex items-center rounded-xl px-2 py-2 text-[var(--foreground)] no-underline'
          >
            <Title order={3}>StassieWine</Title>
          </LinkComponent>

          <ScrollArea className='min-h-0 flex-1'>
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  component={LinkComponent}
                  to={item.to}
                  preload='render'
                  active={isActive(item)}
                  label={t(item.label)}
                  leftSection={<Icon size={18} />}
                  mb={4}
                />
              );
            })}
          </ScrollArea>

          <div className='flex items-center justify-between px-2 pb-1 pt-2'>
            <Tooltip label={`${t('settings.theme')}: ${themeLabel}`} withArrow>
              <ActionIcon
                variant='subtle'
                size='md'
                aria-label={`${t('settings.theme')}: ${themeLabel}`}
                loading={toggleTheme.isPending}
                onClick={() => toggleTheme.mutate(nextTheme[user.theme])}
              >
                {themeIcon}
              </ActionIcon>
            </Tooltip>
            <Dropdown>
              <ActionIcon variant='subtle' size='sm' radius='xl' className='!h-8 !w-8' aria-label={user.email}>
                <Avatar size='sm' color={user.primaryColor} radius='xl'>
                  {user.email.slice(0, 2).toUpperCase()}
                </Avatar>
              </ActionIcon>
              <Dropdown.Popover placement='bottom end'>
                <Dropdown.Menu
                  onAction={(key) => {
                    if (key === 'logout') logout.mutate();
                  }}
                >
                  <Dropdown.Item id='account' textValue={user.email} isDisabled>
                    <Label>{user.email}</Label>
                  </Dropdown.Item>
                  <Separator />
                  <Dropdown.Item id='logout' textValue={t('common.logout')} variant='danger'>
                    <LogOut size={16} />
                    <Label>{t('common.logout')}</Label>
                  </Dropdown.Item>
                </Dropdown.Menu>
              </Dropdown.Popover>
            </Dropdown>
          </div>
        </div>
      </AppShell.Navbar>

      <AppShell.Main>
        <PageTransition>{children}</PageTransition>
      </AppShell.Main>

      <MobileNav
        isAdmin={user.role === 'admin'}
        email={user.email}
        themeIcon={themeIcon}
        themeLabel={themeLabel}
        onToggleTheme={() => toggleTheme.mutate(nextTheme[user.theme])}
        onLogout={() => logout.mutate()}
      />
    </AppShell>
  );
}
