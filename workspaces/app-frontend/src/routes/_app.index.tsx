import { useQuery, useQueryClient } from '@tanstack/react-query';
import { createFileRoute, Link } from '@tanstack/react-router';
import { Alert, Badge, Button, Card, Grid, Group, SimpleGrid, Stack, Text, ThemeIcon, Title } from '@ui/core';
import { useState } from 'react';
import type { ActionItem } from '../components/ActionBar';
import { AddWineChoiceModal } from '../components/AddWineChoiceModal';
import { QuickAddBottleModal } from '../components/BottleDialogs';
import { HistoryFeed } from '../components/HistoryFeed';
import { PageHeader } from '../components/PageHeader';
import { DashboardPageSkeleton } from '../components/PageSkeletons';
import { Archive, CalendarClock, GlassWater, Globe2, ScanLine, Wine } from '../components/ui/icon';
import { get } from '../lib/api';
import { formatDate, formatMoney } from '../lib/format';
import { useI18n } from '../lib/i18n';
import { useMe } from '../lib/queries';
import type { Dashboard } from '../lib/types';

export const Route = createFileRoute('/_app/')({
  component: DashboardPage,
});

function DashboardPage() {
  const { t, locale } = useI18n();
  const me = useMe();
  const user = me.data!;
  const queryClient = useQueryClient();
  const [addBottleOpen, setAddBottleOpen] = useState(false);
  const [addWineOpen, setAddWineOpen] = useState(false);
  const dashboard = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => get<{ dashboard: Dashboard }>('/api/dashboard').then((result) => result.dashboard),
  });

  const headerActions = (disabled = false): ActionItem[] => [
    {
      key: 'add-bottle',
      label: t('wineDetail.addBottle'),
      icon: <GlassWater size={18} />,
      primary: true,
      variant: 'filled',
      onClick: () => setAddBottleOpen(true),
      disabled,
    },
    {
      key: 'add',
      label: t('dashboard.addWine'),
      icon: <Wine size={18} />,
      variant: 'light',
      onClick: () => setAddWineOpen(true),
      disabled,
    },
    {
      key: 'scan',
      label: t('nav.scan'),
      icon: <ScanLine size={18} />,
      to: '/wines/scan',
      variant: 'light',
      disabled,
    },
  ];

  if (dashboard.isLoading) {
    return (
      <Stack gap='lg'>
        <PageHeader title={t('dashboard.title')} actions={headerActions(true)} />
        <DashboardPageSkeleton />
      </Stack>
    );
  }
  if (dashboard.isError || !dashboard.data) {
    return <Alert color='red'>{t('errors.generic')}</Alert>;
  }
  const data = dashboard.data;
  const stats = [
    { label: t('dashboard.wines'), value: String(data.wineCount), icon: Wine, color: user.primaryColor },
    { label: t('dashboard.bottles'), value: String(data.bottleCount), icon: Archive, color: 'teal' },
    { label: t('dashboard.countries'), value: String(data.countries), icon: Globe2, color: 'blue' },
    {
      label: t('dashboard.stockValue'),
      value: formatMoney(data.totalStockValue, user.currency, locale),
      icon: CalendarClock,
      color: 'orange',
    },
  ];

  return (
    <Stack gap='lg'>
      <PageHeader title={t('dashboard.title')} actions={headerActions()} />

      <SimpleGrid cols={{ base: 2, md: 4 }} spacing='sm'>
        {stats.map((item) => {
          const Icon = item.icon;
          return (
            <Card key={item.label} withBorder p={{ base: 'sm', sm: 'md' }} h='100%'>
              <Stack gap='xs' h='100%' justify='space-between'>
                <Group justify='space-between' align='flex-start' gap='xs' wrap='nowrap'>
                  <Text size='xs' c='dimmed' lh={1.3} style={{ flex: 1 }}>
                    {item.label}
                  </Text>
                  <ThemeIcon size={34} variant='light' color={item.color} radius='md'>
                    <Icon size={18} />
                  </ThemeIcon>
                </Group>
                <Text fw={700} fz={{ base: 18, sm: 22 }} lh={1.2} style={{ overflowWrap: 'anywhere' }}>
                  {item.value}
                </Text>
              </Stack>
            </Card>
          );
        })}
      </SimpleGrid>

      <SimpleGrid cols={{ base: 1, xs: 2 }} spacing='sm'>
        {[
          { label: t('dashboard.oldest'), item: data.oldest },
          { label: t('dashboard.youngest'), item: data.youngest },
        ].map(({ label, item }) => (
          <Card key={label} withBorder p={{ base: 'sm', sm: 'md' }}>
            <Stack gap={6}>
              <Text size='xs' c='dimmed'>
                {label}
              </Text>
              {item ? (
                <Group gap='xs' wrap='nowrap' align='center'>
                  <Badge variant='light' size='md' style={{ flexShrink: 0 }}>
                    {item.year}
                  </Badge>
                  <Text
                    component={Link as any}
                    to='/wines/$wineId'
                    params={{ wineId: item.wineId }}
                    fw={600}
                    size='sm'
                    lineClamp={2}
                    style={{ overflowWrap: 'anywhere' }}
                  >
                    {item.wineName}
                  </Text>
                </Group>
              ) : (
                <Text c='dimmed' size='sm'>
                  {t('dashboard.empty')}
                </Text>
              )}
            </Stack>
          </Card>
        ))}
      </SimpleGrid>

      <Grid gap='md'>
        <Grid.Col span={{ base: 12, lg: 7 }}>
          <Stack gap='md'>
            <Card withBorder p={{ base: 'md', sm: 'lg' }} radius='md'>
              <Stack gap='sm'>
                <Group justify='space-between' align='flex-start' wrap='nowrap' gap='xs'>
                  <Stack gap={0}>
                    <Title order={4}>{t('dashboard.soon')}</Title>
                    <Text size='xs' c='dimmed'>
                      {t('dashboard.soonHint')}
                    </Text>
                  </Stack>
                  <Badge>{data.soon.length}</Badge>
                </Group>
                {data.soon.length === 0 ? (
                  <Text c='dimmed' size='sm'>
                    {t('dashboard.noSoon')}
                  </Text>
                ) : (
                  <div className='divide-y divide-[var(--border)]'>
                    {data.soon.map((item) => (
                      <div key={item.bottleId} className='py-3 first:pt-0 last:pb-0'>
                        <Group justify='space-between' align='flex-start' wrap='nowrap' gap='sm'>
                          <Stack gap={2} miw={0}>
                            <Text
                              component={Link as any}
                              to='/wines/$wineId'
                              params={{ wineId: item.wineId }}
                              fw={600}
                              size='sm'
                              lineClamp={1}
                            >
                              {item.wineName} · {item.year}
                            </Text>
                            <Text size='xs' c='dimmed' lineClamp={2}>
                              {item.status === 'opened'
                                ? t('wineDetail.openedUntil', { date: formatDate(item.drinkUntil, locale) })
                                : formatDate(item.drinkUntil, locale)}
                              {item.shelfName ? ` · ${item.shelfName}` : ''}
                              {item.cellLabel ? ` · ${item.cellLabel}` : ''}
                            </Text>
                          </Stack>
                          <Badge
                            size='sm'
                            variant='light'
                            color={item.daysLeft < 0 ? 'red' : item.daysLeft <= 7 ? 'orange' : 'yellow'}
                            style={{ flexShrink: 0 }}
                          >
                            {item.daysLeft < 0
                              ? t('dashboard.overdue')
                              : t('dashboard.daysLeft', { days: item.daysLeft })}
                          </Badge>
                        </Group>
                      </div>
                    ))}
                  </div>
                )}
              </Stack>
            </Card>

            <Card withBorder p={{ base: 'md', sm: 'lg' }} radius='md'>
              <Stack gap='sm'>
                <Group justify='space-between' align='center'>
                  <Title order={4}>{t('dashboard.opened')}</Title>
                  <Badge color='orange' variant='light'>
                    {data.opened.length}
                  </Badge>
                </Group>
                {data.opened.length === 0 ? (
                  <Text c='dimmed' size='sm'>
                    {t('dashboard.noOpened')}
                  </Text>
                ) : (
                  <div className='divide-y divide-[var(--border)]'>
                    {data.opened.map((item) => (
                      <div key={item.bottleId} className='py-3 first:pt-0 last:pb-0'>
                        <Group justify='space-between' align='flex-start' wrap='wrap' gap='xs'>
                          <Stack gap={2} miw={0} style={{ flex: '1 1 160px' }}>
                            <Text
                              component={Link as any}
                              to='/wines/$wineId'
                              params={{ wineId: item.wineId }}
                              fw={600}
                              size='sm'
                              lineClamp={1}
                            >
                              {item.wineName} · {item.year}
                            </Text>
                            {item.openReason && (
                              <Text size='xs' c='dimmed' lineClamp={2}>
                                {item.openReason}
                              </Text>
                            )}
                          </Stack>
                          {item.drinkBy && (
                            <Badge size='sm' variant='light' color={item.overdue ? 'red' : 'orange'}>
                              {t('wineDetail.openedUntil', { date: formatDate(item.drinkBy, locale) })}
                            </Badge>
                          )}
                        </Group>
                      </div>
                    ))}
                  </div>
                )}
              </Stack>
            </Card>
          </Stack>
        </Grid.Col>

        <Grid.Col span={{ base: 12, lg: 5 }}>
          <Card withBorder p={{ base: 'md', sm: 'lg' }} radius='md'>
            <Stack gap='sm'>
              <Group justify='space-between' align='center'>
                <Title order={4}>{t('dashboard.recent')}</Title>
                <Button component={Link as any} to='/history' variant='subtle' size='xs'>
                  {t('dashboard.viewAll')}
                </Button>
              </Group>
              <HistoryFeed events={data.recent.slice(0, 6)} compact />
            </Stack>
          </Card>
        </Grid.Col>
      </Grid>

      <QuickAddBottleModal
        opened={addBottleOpen}
        onClose={() => setAddBottleOpen(false)}
        onDone={() => {
          void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
          void queryClient.invalidateQueries({ queryKey: ['wines'] });
          void queryClient.invalidateQueries({ queryKey: ['wine'] });
          void queryClient.invalidateQueries({ queryKey: ['bottles'] });
          void queryClient.invalidateQueries({ queryKey: ['shelves'] });
          void queryClient.invalidateQueries({ queryKey: ['history'] });
        }}
      />

      <AddWineChoiceModal opened={addWineOpen} onClose={() => setAddWineOpen(false)} />
    </Stack>
  );
}
