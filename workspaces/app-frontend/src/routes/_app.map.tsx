import {
  Alert,
  Badge,
  Button,
  Card,
  Grid,
  Group,
  Loader,
  NavLink,
  Paper,
  SimpleGrid,
  Stack,
  Text,
  Title,
} from '@mantine/core';
import { useQuery } from '@tanstack/react-query';
import { createFileRoute, Link } from '@tanstack/react-router';
import { geoNaturalEarth1, geoPath } from 'd3-geo';
import { useMemo, useState } from 'react';
import { feature } from 'topojson-client';
import worldData from 'world-atlas/countries-110m.json';
import { InfoTile } from '../components/InfoTile';
import { PageHeader } from '../components/PageHeader';
import { get } from '../lib/api';
import { countryInfo, countryName } from '../lib/countries';
import { formatNumber } from '../lib/format';
import { useI18n } from '../lib/i18n';
import type { CountryStat } from '../lib/types';

export const Route = createFileRoute('/_app/map')({
  component: MapPage,
});

const WIDTH = 960;
const HEIGHT = 500;

function MapPage() {
  const { t, locale } = useI18n();
  const [selected, setSelected] = useState<string | null>(null);
  const stats = useQuery({
    queryKey: ['map-data'],
    queryFn: () => get<{ countries: CountryStat[] }>('/api/map-data').then((result) => result.countries),
  });

  const { features, project } = useMemo(() => {
    const topology = worldData as any;
    const collection = feature(topology, topology.objects.countries) as any;
    const projection = geoNaturalEarth1().fitSize([WIDTH, HEIGHT], collection as any);
    const pathGenerator = geoPath(projection);
    return {
      features: (collection.features as any[]).map((item) => ({
        id: String(item.id),
        d: pathGenerator(item) ?? '',
      })),
      project: (lon: number, lat: number) => projection([lon, lat]) ?? [0, 0],
    };
  }, []);

  const countries = stats.data ?? [];
  const selectedStat = selected ? countries.find((item) => item.countryCode === selected) : null;
  const totalWines = countries.reduce((sum, item) => sum + item.wines, 0);
  const totalBottles = countries.reduce((sum, item) => sum + item.bottles, 0);

  const toggleCountry = (code: string) => setSelected((current) => (current === code ? null : code));

  return (
    <Stack gap='lg'>
      <PageHeader title={t('map.title')} />

      {stats.isLoading && (
        <Group justify='center' p='xl'>
          <Loader />
        </Group>
      )}
      {stats.isError && <Alert color='red'>{t('errors.generic')}</Alert>}

      {stats.data && countries.length === 0 && (
        <Paper withBorder p='xl' radius='md'>
          <Stack align='center' gap='sm'>
            <Text c='dimmed'>{t('map.empty')}</Text>
            <Button component={Link as any} to='/wines/new'>
              {t('dashboard.addWine')}
            </Button>
          </Stack>
        </Paper>
      )}

      {countries.length > 0 && (
        <>
          <Paper withBorder p={{ base: 'sm', sm: 'md' }} radius='md'>
            <SimpleGrid cols={3} spacing='sm'>
              <InfoTile label={t('dashboard.countries')} value={countries.length} />
              <InfoTile label={t('dashboard.wines')} value={totalWines} />
              <InfoTile label={t('dashboard.bottles')} value={totalBottles} />
            </SimpleGrid>
          </Paper>

          <Card withBorder p={{ base: 'xs', sm: 'md' }} radius='md'>
            <svg
              className='wine-map'
              viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
              role='img'
              aria-label={t('map.title')}
              style={{ width: '100%', height: 'auto', borderRadius: 'var(--mantine-radius-sm)', display: 'block' }}
            >
              <g>
                {features.map((country) => (
                  <path key={country.id} d={country.d} className='wine-map-land' />
                ))}
              </g>
              <g>
                {countries.map((stat) => {
                  const info = countryInfo(stat.countryCode);
                  if (!info) return null;
                  const [x, y] = project(info.lon, info.lat);
                  const isSelected = selected === stat.countryCode;
                  const radius = Math.min(16, 4 + Math.sqrt(stat.wines) * 2.2);
                  const labelOnLeft = x > WIDTH - 140;
                  return (
                    // biome-ignore lint/a11y/useSemanticElements: SVG marker is a map point, not an HTML button
                    <g
                      key={stat.countryCode}
                      role='button'
                      tabIndex={0}
                      aria-label={countryName(stat.countryCode, locale)}
                      aria-pressed={isSelected}
                      onClick={() => toggleCountry(stat.countryCode)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault();
                          toggleCountry(stat.countryCode);
                        }
                      }}
                      style={{ cursor: 'pointer' }}
                    >
                      {isSelected && (
                        <circle
                          cx={x}
                          cy={y}
                          r={radius + 5}
                          fill='var(--mantine-primary-color-filled)'
                          fillOpacity={0.2}
                        />
                      )}
                      <circle
                        cx={x}
                        cy={y}
                        r={radius}
                        fill='var(--mantine-primary-color-filled)'
                        fillOpacity={isSelected ? 1 : 0.65}
                        stroke='var(--mantine-color-body)'
                        strokeWidth={isSelected ? 2.5 : 1}
                      />
                      {isSelected && (
                        <text
                          x={labelOnLeft ? x - radius - 6 : x + radius + 6}
                          y={y + 4}
                          textAnchor={labelOnLeft ? 'end' : 'start'}
                          fontSize={12}
                          fontWeight={600}
                          fill='var(--mantine-color-text)'
                          stroke='var(--mantine-color-body)'
                          strokeWidth={3}
                          paintOrder='stroke'
                        >
                          {countryName(stat.countryCode, locale)}
                        </text>
                      )}
                      <title>
                        {countryName(stat.countryCode, locale)} · {t('map.wines', { count: stat.wines })}
                      </title>
                    </g>
                  );
                })}
              </g>
            </svg>
          </Card>

          <Grid gap='md'>
            <Grid.Col span={{ base: 12, lg: 5 }}>
              <Card withBorder p={{ base: 'md', sm: 'lg' }} radius='md' h='100%'>
                {selectedStat ? (
                  <Stack gap='md'>
                    <Group justify='space-between' align='flex-start' wrap='wrap' gap='sm'>
                      <Title order={4}>{countryName(selectedStat.countryCode, locale)}</Title>
                      <Button
                        component={Link as any}
                        to='/wines'
                        search={{ country: selectedStat.countryCode }}
                        variant='light'
                        size='xs'
                      >
                        {t('map.showWines')}
                      </Button>
                    </Group>
                    <SimpleGrid cols={3} spacing='sm'>
                      <InfoTile label={t('dashboard.wines')} value={selectedStat.wines} />
                      <InfoTile label={t('dashboard.bottles')} value={selectedStat.bottles} />
                      <InfoTile
                        label={t('wines.rating')}
                        value={
                          selectedStat.avgRating != null ? `★ ${formatNumber(selectedStat.avgRating, locale)}` : '-'
                        }
                      />
                    </SimpleGrid>
                  </Stack>
                ) : (
                  <Stack justify='center' h='100%' mih={100}>
                    <Text c='dimmed' ta='center'>
                      {t('map.noCountry')}
                    </Text>
                  </Stack>
                )}
              </Card>
            </Grid.Col>

            <Grid.Col span={{ base: 12, lg: 7 }}>
              <Card withBorder p='xs' radius='md'>
                <Stack gap={2}>
                  {countries.map((stat) => (
                    <NavLink
                      key={stat.countryCode}
                      component='button'
                      type='button'
                      active={selected === stat.countryCode}
                      label={
                        <Text fw={600} size='sm'>
                          {countryName(stat.countryCode, locale)}
                        </Text>
                      }
                      description={stat.avgRating != null ? `★ ${formatNumber(stat.avgRating, locale)}` : undefined}
                      rightSection={
                        <Group gap={4} wrap='nowrap'>
                          <Badge size='xs' variant='light' title={t('map.wines', { count: stat.wines })}>
                            {stat.wines}
                          </Badge>
                          <Badge
                            size='xs'
                            variant='outline'
                            color='teal'
                            title={t('map.bottles', { count: stat.bottles })}
                          >
                            {stat.bottles}
                          </Badge>
                        </Group>
                      }
                      onClick={() => toggleCountry(stat.countryCode)}
                    />
                  ))}
                </Stack>
              </Card>
            </Grid.Col>
          </Grid>
        </>
      )}
    </Stack>
  );
}
