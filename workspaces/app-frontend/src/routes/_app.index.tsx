import { Alert, Badge, Button, Card, Group, Loader, SimpleGrid, Stack, Text, ThemeIcon, Title } from '@mantine/core';
import { useQuery } from '@tanstack/react-query';
import { createFileRoute, Link } from '@tanstack/react-router';
import { HistoryFeed } from '../components/HistoryFeed';
import { Archive, CalendarClock, Globe2, ImageUp, ScanLine, Wine } from '../components/ui/icon';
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
  const dashboard = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => get<{ dashboard: Dashboard }>('/api/dashboard').then((result) => result.dashboard),
  });

  if (dashboard.isLoading) {
    return (
      <Group justify='center' p='xl'>
        <Loader />
      </Group>
    );
  }
  if (dashboard.isError || !dashboard.data) {
    return <Alert color='red'>{t('errors.generic')}</Alert>;
  }
  const data = dashboard.data;
  const statCards = [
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
      <Group justify='space-between' align='center' wrap='wrap'>
        <Title order={2}>{t('dashboard.title')}</Title>
        <Group gap='xs'>
          <Button component={Link as any} to='/wines/new' leftSection={<Wine size={16} />}>
            {t('dashboard.addWine')}
          </Button>
          <Button component={Link as any} to='/scan' variant='light' leftSection={<ScanLine size={16} />}>
            {t('nav.scan')}
          </Button>
          <Button component={Link as any} to='/import' variant='light' leftSection={<ImageUp size={16} />}>
            {t('nav.import')}
          </Button>
        </Group>
      </Group>

      <SimpleGrid cols={{ base: 1, xs: 2, lg: 4 }}>
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <Card key={card.label} withBorder padding='lg' radius='md'>
              <Group justify='space-between'>
                <Stack gap={2}>
                  <Text size='sm' c='dimmed'>
                    {card.label}
                  </Text>
                  <Text fw={700} size='xl'>
                    {card.value}
                  </Text>
                </Stack>
                <ThemeIcon size='lg' variant='light' color={card.color}>
                  <Icon size={20} />
                </ThemeIcon>
              </Group>
            </Card>
          );
        })}
      </SimpleGrid>

      <SimpleGrid cols={{ base: 1, md: 2 }}>
        <Card withBorder padding='lg' radius='md'>
          <Stack gap='xs'>
            <Text size='sm' c='dimmed'>
              {t('dashboard.oldest')}
            </Text>
            {data.oldest ? (
              <Group gap='xs'>
                <Badge size='lg' variant='light'>
                  {data.oldest.year}
                </Badge>
                <Text component={Link as any} to='/wines/$wineId' params={{ wineId: data.oldest.wineId }} fw={600}>
                  {data.oldest.wineName}
                </Text>
              </Group>
            ) : (
              <Text c='dimmed'>{t('dashboard.empty')}</Text>
            )}
          </Stack>
        </Card>
        <Card withBorder padding='lg' radius='md'>
          <Stack gap='xs'>
            <Text size='sm' c='dimmed'>
              {t('dashboard.youngest')}
            </Text>
            {data.youngest ? (
              <Group gap='xs'>
                <Badge size='lg' variant='light'>
                  {data.youngest.year}
                </Badge>
                <Text component={Link as any} to='/wines/$wineId' params={{ wineId: data.youngest.wineId }} fw={600}>
                  {data.youngest.wineName}
                </Text>
              </Group>
            ) : (
              <Text c='dimmed'>{t('dashboard.empty')}</Text>
            )}
          </Stack>
        </Card>
      </SimpleGrid>

      <SimpleGrid cols={{ base: 1, lg: 2 }} style={{ alignItems: 'flex-start' }}>
        <Card withBorder padding='lg' radius='md'>
          <Stack gap='sm'>
            <Group justify='space-between'>
              <Stack gap={0}>
                <Title order={4}>{t('dashboard.soon')}</Title>
                <Text size='xs' c='dimmed'>
                  {t('dashboard.soonHint')}
                </Text>
              </Stack>
              <Badge>{data.soon.length}</Badge>
            </Group>
            {data.soon.length === 0 ? (
              <Text c='dimmed'>{t('dashboard.noSoon')}</Text>
            ) : (
              data.soon.map((item) => (
                <Card key={item.bottleId} withBorder padding='sm' radius='sm'>
                  <Group justify='space-between' wrap='wrap' gap='xs'>
                    <Stack gap={2}>
                      <Text component={Link as any} to='/wines/$wineId' params={{ wineId: item.wineId }} fw={600}>
                        {item.wineName} · {item.year}
                      </Text>
                      <Text size='xs' c='dimmed'>
                        {formatDate(item.drinkUntil, locale)}
                        {item.shelfName ? ` · ${item.shelfName}` : ''}
                        {item.cellLabel ? ` · ${item.cellLabel}` : ''}
                      </Text>
                    </Stack>
                    <Badge color={item.daysLeft < 0 ? 'red' : item.daysLeft <= 7 ? 'orange' : 'yellow'}>
                      {item.daysLeft < 0 ? t('dashboard.overdue') : t('dashboard.daysLeft', { days: item.daysLeft })}
                    </Badge>
                  </Group>
                </Card>
              ))
            )}
          </Stack>
        </Card>

        <Stack gap='lg'>
          <Card withBorder padding='lg' radius='md'>
            <Stack gap='sm'>
              <Group justify='space-between'>
                <Title order={4}>{t('dashboard.opened')}</Title>
                <Badge color='orange'>{data.opened.length}</Badge>
              </Group>
              {data.opened.length === 0 ? (
                <Text c='dimmed'>{t('dashboard.noOpened')}</Text>
              ) : (
                data.opened.map((item) => (
                  <Card key={item.bottleId} withBorder padding='sm' radius='sm'>
                    <Group justify='space-between' wrap='wrap' gap='xs'>
                      <Stack gap={2}>
                        <Text component={Link as any} to='/wines/$wineId' params={{ wineId: item.wineId }} fw={600}>
                          {item.wineName} · {item.year}
                        </Text>
                        {item.openReason && (
                          <Text size='xs' c='dimmed'>
                            {item.openReason}
                          </Text>
                        )}
                      </Stack>
                      {item.drinkBy && (
                        <Badge color={item.overdue ? 'red' : 'orange'}>
                          {t('wineDetail.openedUntil', { date: formatDate(item.drinkBy, locale) })}
                        </Badge>
                      )}
                    </Group>
                  </Card>
                ))
              )}
            </Stack>
          </Card>

          <Card withBorder padding='lg' radius='md'>
            <Stack gap='sm'>
              <Group justify='space-between'>
                <Title order={4}>{t('dashboard.recent')}</Title>
                <Button component={Link as any} to='/history' variant='subtle' size='xs'>
                  {t('dashboard.viewAll')}
                </Button>
              </Group>
              <HistoryFeed events={data.recent} />
            </Stack>
          </Card>
        </Stack>
      </SimpleGrid>
    </Stack>
  );
}
