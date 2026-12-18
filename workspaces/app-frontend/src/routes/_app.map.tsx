import { Alert, Badge, Button, Card, Group, Loader, Paper, SimpleGrid, Stack, Text, Title } from '@mantine/core';
import { useQuery } from '@tanstack/react-query';
import { createFileRoute, Link } from '@tanstack/react-router';
import { geoNaturalEarth1, geoPath } from 'd3-geo';
import { useMemo, useState } from 'react';
import { feature } from 'topojson-client';
import worldData from 'world-atlas/countries-110m.json';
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

  return (
    <Stack gap='lg'>
      <Group justify='space-between' align='center' wrap='wrap'>
        <Title order={2}>{t('map.title')}</Title>
        <Group gap='xs'>
          <Badge variant='light'>{t('map.countries', { count: countries.length })}</Badge>
          <Badge variant='light' color='teal'>
            {t('map.wines', { count: totalWines })}
          </Badge>
          <Badge variant='light' color='grape'>
            {t('map.bottles', { count: totalBottles })}
          </Badge>
        </Group>
      </Group>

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
        <SimpleGrid cols={{ base: 1, lg: 3 }} style={{ alignItems: 'flex-start' }}>
          <Card withBorder padding='md' radius='md' style={{ gridColumn: 'span 2' }}>
            <Stack gap='xs'>
              <Text size='xs' c='dimmed'>
                {t('map.hint')}
              </Text>
              <svg
                className='wine-map'
                viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
                role='img'
                aria-label={t('map.title')}
                style={{ width: '100%', height: 'auto', borderRadius: 'var(--mantine-radius-sm)' }}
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
                    return (
                      // biome-ignore lint/a11y/useSemanticElements: SVG marker is a map point, not an HTML button
                      <g
                        key={stat.countryCode}
                        role='button'
                        tabIndex={0}
                        aria-label={countryName(stat.countryCode, locale)}
                        onClick={() => setSelected(stat.countryCode)}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter' || event.key === ' ') setSelected(stat.countryCode);
                        }}
                        style={{ cursor: 'pointer' }}
                      >
                        <circle
                          cx={x}
                          cy={y}
                          r={radius}
                          fill='var(--mantine-primary-color-filled)'
                          fillOpacity={isSelected ? 0.95 : 0.65}
                          stroke='var(--mantine-color-body)'
                          strokeWidth={isSelected ? 2.5 : 1}
                        />
                        <title>
                          {countryName(stat.countryCode, locale)} · {t('map.wines', { count: stat.wines })}
                        </title>
                      </g>
                    );
                  })}
                </g>
              </svg>
            </Stack>
          </Card>

          <Stack gap='md'>
            {selectedStat ? (
              <Card withBorder padding='lg' radius='md'>
                <Stack gap='xs'>
                  <Title order={4}>{countryName(selectedStat.countryCode, locale)}</Title>
                  <Group gap='xs' wrap='wrap'>
                    <Badge variant='light'>{t('map.wines', { count: selectedStat.wines })}</Badge>
                    <Badge variant='light' color='teal'>
                      {t('map.bottles', { count: selectedStat.bottles })}
                    </Badge>
                    {selectedStat.avgRating != null && (
                      <Badge variant='outline'>★ {formatNumber(selectedStat.avgRating, locale)}</Badge>
                    )}
                  </Group>
                </Stack>
              </Card>
            ) : (
              <Card withBorder padding='lg' radius='md'>
                <Text c='dimmed'>{t('map.noCountry')}</Text>
              </Card>
            )}

            <Card withBorder padding='md' radius='md'>
              <Stack gap='xs'>
                {countries.map((stat) => (
                  <Card
                    key={stat.countryCode}
                    component='button'
                    type='button'
                    withBorder
                    padding='xs'
                    radius='sm'
                    onClick={() => setSelected(stat.countryCode)}
                    style={{
                      cursor: 'pointer',
                      textAlign: 'left',
                      backgroundColor:
                        selected === stat.countryCode ? 'var(--mantine-primary-color-light)' : 'transparent',
                    }}
                  >
                    <Group justify='space-between' wrap='nowrap'>
                      <Text fw={600} size='sm'>
                        {countryName(stat.countryCode, locale)}
                      </Text>
                      <Group gap={4} wrap='nowrap'>
                        <Badge size='xs' variant='light'>
                          {stat.wines}
                        </Badge>
                        <Badge size='xs' variant='outline' color='teal'>
                          {stat.bottles}
                        </Badge>
                      </Group>
                    </Group>
                  </Card>
                ))}
              </Stack>
            </Card>
          </Stack>
        </SimpleGrid>
      )}
    </Stack>
  );
}
