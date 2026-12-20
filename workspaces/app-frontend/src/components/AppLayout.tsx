import {
  ActionIcon,
  AppShell,
  Avatar,
  Burger,
  Group,
  Menu,
  NavLink,
  ScrollArea,
  Text,
  Title,
  Tooltip,
  useComputedColorScheme,
} from '@mantine/core';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useRouterState } from '@tanstack/react-router';
import { type ReactNode, useState } from 'react';
import { post, put } from '../lib/api';
import { useI18n } from '../lib/i18n';
import type { MessageKey } from '../lib/messages';
import { ME_QUERY_KEY, writeCachedAppearance } from '../lib/queries';
import type { User } from '../lib/types';
import { showError } from '../lib/ui';
import {
  Archive,
  BookOpen,
  History,
  LayoutDashboard,
  LogOut,
  Map as MapIcon,
  Moon,
  ScanLine,
  Settings,
  Sparkles,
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
  { to: '/scan', label: 'nav.scan', icon: ScanLine },
  { to: '/import', label: 'nav.import', icon: Sparkles },
  { to: '/map', label: 'nav.map', icon: MapIcon },
  { to: '/history', label: 'nav.history', icon: History },
  { to: '/dictionaries', label: 'nav.dictionaries', icon: BookOpen },
  { to: '/settings', label: 'nav.settings', icon: Settings },
];

export function AppLayout({ user, children }: { user: User; children: ReactNode }) {
  const { t } = useI18n();
  const [opened, setOpened] = useState(false);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const computed = useComputedColorScheme('light');

  const logout = useMutation({
    mutationFn: () => post('/api/auth/logout'),
    onSuccess: async () => {
      queryClient.setQueryData(ME_QUERY_KEY, null);
      await navigate({ to: '/login' });
    },
    onError: (error) => showError(error, t('errors.generic')),
  });

  const toggleTheme = useMutation({
    mutationFn: (nextTheme: 'light' | 'dark') =>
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
      ? [...BASE_NAV, { to: '/admin/users', label: 'nav.admin' as MessageKey, icon: Users }]
      : BASE_NAV;

  const isActive = (item: NavItem) => {
    if (item.exact) return pathname === item.to || pathname === '/';
    return pathname === item.to || pathname.startsWith(`${item.to}/`);
  };

  const LinkComponent = Link as any;

  return (
    <AppShell
      header={{ height: 60 }}
      navbar={{ width: 250, breakpoint: 'sm', collapsed: { mobile: !opened } }}
      padding='md'
    >
      <AppShell.Header>
        <Group h='100%' px='md' justify='space-between' wrap='nowrap'>
          <Group gap='sm' wrap='nowrap'>
            <Burger
              opened={opened}
              onClick={() => setOpened((value) => !value)}
              hiddenFrom='sm'
              size='sm'
              aria-label={t('nav.openMenu')}
            />
            <Title order={3}>StassieWine</Title>
          </Group>
          <Group gap='xs' wrap='nowrap'>
            <Tooltip label={computed === 'dark' ? t('settings.theme.light') : t('settings.theme.dark')} withArrow>
              <ActionIcon
                variant='subtle'
                size='lg'
                aria-label={t('settings.theme')}
                loading={toggleTheme.isPending}
                onClick={() => toggleTheme.mutate(computed === 'dark' ? 'light' : 'dark')}
              >
                {computed === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
              </ActionIcon>
            </Tooltip>
            <Menu position='bottom-end' withinPortal>
              <Menu.Target>
                <ActionIcon variant='subtle' size='lg' radius='xl' aria-label={user.email}>
                  <Avatar size='sm' color={user.primaryColor} radius='xl'>
                    {user.email.slice(0, 2).toUpperCase()}
                  </Avatar>
                </ActionIcon>
              </Menu.Target>
              <Menu.Dropdown>
                <Menu.Label>{user.email}</Menu.Label>
                <Menu.Item leftSection={<LogOut size={16} />} onClick={() => logout.mutate()}>
                  {t('common.logout')}
                </Menu.Item>
              </Menu.Dropdown>
            </Menu>
          </Group>
        </Group>
      </AppShell.Header>

      <AppShell.Navbar p='sm'>
        <ScrollArea>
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
                onClick={() => setOpened(false)}
                mb={4}
              />
            );
          })}
        </ScrollArea>
      </AppShell.Navbar>

      <AppShell.Main>
        <div style={{ maxWidth: 1400, margin: '0 auto' }}>{children}</div>
        <Text size='xs' c='dimmed' ta='center' mt='xl'>
          StassieWine
        </Text>
      </AppShell.Main>
    </AppShell>
  );
}
