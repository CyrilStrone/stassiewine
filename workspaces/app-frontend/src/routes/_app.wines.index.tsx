import { Table as HeroTable } from '@heroui/react';
import { type DictionaryKind, WINE_TYPES } from '@stassiewine/contracts';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { createFileRoute, Link } from '@tanstack/react-router';
import {
  ActionIcon,
  Alert,
  Anchor,
  AspectRatio,
  Badge,
  Button,
  Card,
  Collapse,
  Group,
  Image,
  Loader,
  SimpleGrid,
  Stack,
  Text,
  TextInput,
} from '@ui/core';
import { useDisclosure } from '@ui/hooks';
import { useMemo, useState } from 'react';
import { AdaptiveSelect } from '../components/AdaptiveSelect';
import { AddWineChoiceModal } from '../components/AddWineChoiceModal';
import { CountrySelect } from '../components/CountrySelect';
import { NumberField } from '../components/NumberField';
import { PageHeader } from '../components/PageHeader';
import { WinesPageSkeleton } from '../components/PageSkeletons';
import { PageTabs } from '../components/PageTabs';
import { StateView } from '../components/StateView';
import { Filter, LayoutGrid, List, ScanLine, Search, Wine, X } from '../components/ui/icon';
import { get, withQuery } from '../lib/api';
import { countryName } from '../lib/countries';
import { formatMoney, formatNumber, formatVolume, sweetnessLabel, wineTypeLabel } from '../lib/format';
import { useI18n } from '../lib/i18n';
import { useMe } from '../lib/queries';
import type { DictionaryItem, WineListItem } from '../lib/types';

export const Route = createFileRoute('/_app/wines/')({
  component: WinesPage,
  validateSearch: (search: Record<string, unknown>) => ({
    country: typeof search.country === 'string' && search.country ? search.country.toUpperCase() : undefined,
  }),
});

interface Filters {
  search: string;
  availability: string | null;
  type: string | null;
  country: string | null;
  grape: string;
  food: string;
  attribute: string;
  abvMin: number | null;
  abvMax: number | null;
  ratingMin: number | null;
  priceMin: number | null;
  priceMax: number | null;
  year: number | null;
  sort: string;
}

const EMPTY_FILTERS: Filters = {
  search: '',
  availability: null,
  type: null,
  country: null,
  grape: '',
  food: '',
  attribute: '',
  abvMin: null,
  abvMax: null,
  ratingMin: null,
  priceMin: null,
  priceMax: null,
  year: null,
  sort: 'new',
};

function WinesPage() {
  const { t, locale } = useI18n();
  const user = useMe().data!;
  const search = Route.useSearch();
  const [filters, setFilters] = useState<Filters>(() => ({
    ...EMPTY_FILTERS,
    country: search.country ?? null,
  }));
  const [opened, { toggle }] = useDisclosure(false);
  const [view, setView] = useState<'grid' | 'list'>(user.compactList ? 'list' : 'grid');
  const [addWineOpen, setAddWineOpen] = useState(false);

  const queryParams = useMemo(
    () => ({
      search: filters.search,
      availability: filters.availability ?? undefined,
      type: filters.type ?? undefined,
      country: filters.country ?? undefined,
      grape: filters.grape,
      food: filters.food,
      attribute: filters.attribute,
      abvMin: filters.abvMin ?? undefined,
      abvMax: filters.abvMax ?? undefined,
      ratingMin: filters.ratingMin ?? undefined,
      priceMin: filters.priceMin ?? undefined,
      priceMax: filters.priceMax ?? undefined,
      year: filters.year ?? undefined,
      sort: filters.sort,
    }),
    [filters],
  );

  const wines = useQuery({
    queryKey: ['wines', queryParams],
    queryFn: () => get<{ items: WineListItem[] }>(withQuery('/api/wines', queryParams)).then((result) => result.items),
    placeholderData: keepPreviousData,
  });
  const dictionaries = useQuery({
    queryKey: ['dictionaries'],
    queryFn: () => get<{ items: DictionaryItem[] }>('/api/dictionaries').then((result) => result.items),
    staleTime: 60_000,
  });
  const dictionaryOptions = (kind: DictionaryKind, current: string) => {
    const names = (dictionaries.data ?? []).filter((item) => item.kind === kind).map((item) => item.name);
    const values = current.trim() && !names.includes(current) ? [current, ...names] : names;
    return values.map((name) => ({ value: name, label: name }));
  };

  const update = <K extends keyof Filters>(key: K, value: Filters[K]) =>
    setFilters((current) => ({ ...current, [key]: value }));

  const activeFilterCount = [
    filters.type,
    filters.country,
    filters.grape.trim(),
    filters.food.trim(),
    filters.attribute.trim(),
    filters.abvMin,
    filters.abvMax,
    filters.ratingMin,
    filters.priceMin,
    filters.priceMax,
    filters.year,
  ].filter((value) => value !== null && value !== '').length;
  const hasActiveFilters = activeFilterCount > 0;
  const resetFilters = () =>
    setFilters((current) => ({
      ...EMPTY_FILTERS,
      search: current.search,
      sort: current.sort,
      availability: current.availability,
    }));

  const typeOptions = WINE_TYPES.map((type) => ({ value: type, label: wineTypeLabel(type, locale) }));
  const columns = user.gridColumns ? { base: 1, xs: 2, sm: 3, lg: user.gridColumns } : { base: 1, xs: 2, sm: 3, lg: 3 };
  const items = wines.data ?? [];

  return (
    <Stack gap='lg'>
      <PageHeader
        title={t('wines.title')}
        actions={[
          {
            key: 'add-wine',
            label: t('dashboard.addWine'),
            icon: <Wine size={18} />,
            primary: true,
            variant: 'filled',
            onClick: () => setAddWineOpen(true),
          },
          {
            key: 'scan',
            label: t('nav.scan'),
            icon: <ScanLine size={18} />,
            to: '/wines/scan',
            variant: 'light',
          },
        ]}
      />

      <PageTabs
        tabs={[
          { key: 'all', label: t('common.all') },
          { key: 'in_stock', label: t('wines.inStock') },
          { key: 'out_of_stock', label: t('wines.outOfStock') },
        ]}
        value={filters.availability ?? 'all'}
        onChange={(value) => update('availability', value === 'all' ? null : value)}
      />

      <Card withBorder p={{ base: 'sm', sm: 'md' }} radius='md'>
        <Stack gap='sm'>
          <TextInput
            placeholder={t('wines.search')}
            aria-label={t('wines.search')}
            leftSection={<Search size={16} />}
            value={filters.search}
            onChange={(event) => update('search', event.currentTarget.value)}
          />
          <Group align='flex-end' gap='xs' wrap='wrap'>
            <AdaptiveSelect
              label={t('wines.sort')}
              value={filters.sort}
              onChange={(value) => update('sort', value ?? 'new')}
              data={[
                { value: 'new', label: t('wines.sort.new') },
                { value: 'name', label: t('wines.sort.name') },
                { value: 'drink_until', label: t('wines.sort.drink_until') },
                { value: 'avg_price', label: t('wines.sort.avg_price') },
                { value: 'rating', label: t('wines.sort.rating') },
              ]}
              allowDeselect={false}
              w={{ base: '100%', xs: 220 }}
            />
            <Button
              variant={opened || hasActiveFilters ? 'filled' : 'light'}
              leftSection={<Filter size={16} />}
              rightSection={
                hasActiveFilters ? (
                  <Badge size='sm' variant='white' radius='xl' px={6} tt='none'>
                    {activeFilterCount}
                  </Badge>
                ) : undefined
              }
              onClick={toggle}
              w={{ base: '100%', xs: 'auto' }}
            >
              {t('wines.filters')}
            </Button>
            <Button
              variant='subtle'
              leftSection={<X size={16} />}
              disabled={!hasActiveFilters}
              onClick={resetFilters}
              w={{ base: '100%', xs: 'auto' }}
            >
              {t('common.reset')}
            </Button>
          </Group>

          <Collapse expanded={opened}>
            <SimpleGrid cols={{ base: 1, xs: 2, md: 3, lg: 4 }} mt='sm' spacing='sm'>
              <AdaptiveSelect
                label={t('wines.type')}
                value={filters.type}
                onChange={(value) => update('type', value)}
                clearable
                placeholder={t('common.all')}
                data={typeOptions}
              />
              <CountrySelect
                label={t('wines.country')}
                value={filters.country}
                onChange={(value) => update('country', value)}
              />
              <AdaptiveSelect
                label={t('wines.grape')}
                data={dictionaryOptions('grape', filters.grape)}
                value={filters.grape || null}
                onChange={(value) => update('grape', value ?? '')}
                clearable
                searchable
                placeholder={t('common.all')}
              />
              <AdaptiveSelect
                label={t('wines.food')}
                data={dictionaryOptions('food', filters.food)}
                value={filters.food || null}
                onChange={(value) => update('food', value ?? '')}
                clearable
                searchable
                placeholder={t('common.all')}
              />
              <AdaptiveSelect
                label={t('wines.attribute')}
                data={dictionaryOptions('attribute', filters.attribute)}
                value={filters.attribute || null}
                onChange={(value) => update('attribute', value ?? '')}
                clearable
                searchable
                placeholder={t('common.all')}
              />
              <NumberField
                label={t('wines.abvMin')}
                value={filters.abvMin}
                onChange={(v) => update('abvMin', v)}
                min={0}
                max={100}
                decimalScale={1}
              />
              <NumberField
                label={t('wines.abvMax')}
                value={filters.abvMax}
                onChange={(v) => update('abvMax', v)}
                min={0}
                max={100}
                decimalScale={1}
              />
              <NumberField
                label={t('wines.ratingMin')}
                value={filters.ratingMin}
                onChange={(v) => update('ratingMin', v)}
                min={0}
                max={10}
                decimalScale={1}
              />
              <NumberField
                label={t('wines.priceMin')}
                value={filters.priceMin}
                onChange={(v) => update('priceMin', v)}
                min={0}
                decimalScale={2}
              />
              <NumberField
                label={t('wines.priceMax')}
                value={filters.priceMax}
                onChange={(v) => update('priceMax', v)}
                min={0}
                decimalScale={2}
              />
              <NumberField
                label={t('wines.year')}
                value={filters.year}
                onChange={(v) => update('year', v)}
                min={1700}
                max={2200}
                allowDecimal={false}
              />
            </SimpleGrid>
          </Collapse>
        </Stack>
      </Card>

      {wines.isLoading && <WinesPageSkeleton view={view} columns={columns} />}
      {wines.isError && <Alert color='red'>{t('errors.generic')}</Alert>}

      {!wines.isLoading && !wines.isError && (
        <>
          <Group justify='space-between' align='center' wrap='wrap' gap='xs'>
            <Group gap='xs' align='center'>
              <Text size='sm' c='dimmed'>
                {t('wines.total', { count: items.length })}
              </Text>
              {wines.isFetching && <Loader size='xs' />}
            </Group>
            <Group gap={4}>
              <ActionIcon
                variant={view === 'grid' ? 'filled' : 'light'}
                onClick={() => setView('grid')}
                aria-label={t('wines.grid')}
              >
                <LayoutGrid size={18} />
              </ActionIcon>
              <ActionIcon
                variant={view === 'list' ? 'filled' : 'light'}
                onClick={() => setView('list')}
                aria-label={t('wines.list')}
              >
                <List size={18} />
              </ActionIcon>
            </Group>
          </Group>

          {items.length === 0 ? (
            filters.search.trim() || filters.availability || hasActiveFilters ? (
              <StateView
                icon={<Wine size={26} />}
                title={t('wines.noMatches')}
                description={t('wines.noMatchesHint')}
              />
            ) : (
              <StateView icon={<Wine size={26} />} title={t('wines.empty')} description={t('wines.emptyHint')} />
            )
          ) : view === 'grid' ? (
            <SimpleGrid cols={columns} spacing='md'>
              {items.map((wine) => (
                <Card
                  key={wine.id}
                  component={Link as any}
                  to='/wines/$wineId'
                  params={{ wineId: wine.id }}
                  withBorder
                  padding={0}
                  style={{
                    textDecoration: 'none',
                    color: 'inherit',
                    display: 'flex',
                    flexDirection: 'column',
                    overflow: 'hidden',
                  }}
                >
                  <AspectRatio ratio={16 / 9}>
                    {wine.primaryPhotoUrl ? (
                      <Image src={wine.primaryPhotoUrl} alt={wine.name} className='wine-photo' />
                    ) : (
                      <div className='flex h-full w-full items-center justify-center bg-[var(--accent-soft)] text-[var(--accent)]'>
                        <Wine size={30} />
                      </div>
                    )}
                  </AspectRatio>
                  <Stack gap='sm' p='md' style={{ flex: 1 }}>
                    <Stack gap={4}>
                      <Text fw={700} size='md' lineClamp={2} lh={1.3} style={{ overflowWrap: 'anywhere' }}>
                        {wine.name}
                      </Text>
                      <Text size='xs' c='dimmed' lineClamp={1}>
                        {[
                          wine.countryCode ? countryName(wine.countryCode, locale) : null,
                          wine.minYear
                            ? wine.minYear === wine.maxYear
                              ? String(wine.minYear)
                              : `${wine.minYear}–${wine.maxYear}`
                            : t('wines.noVintage'),
                          wine.volumeMl ? formatVolume(wine.volumeMl, locale) : null,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </Text>
                    </Stack>
                    <Group gap={4} wrap='wrap'>
                      <Badge size='xs' variant='light' tt='none'>
                        {wineTypeLabel(wine.type, locale)}
                      </Badge>
                      <Badge size='xs' variant='outline' tt='none'>
                        {sweetnessLabel(wine.sweetness, locale)}
                      </Badge>
                    </Group>
                    <Stack gap='xs' mt='auto' pt='xs' className='border-t border-[var(--border)]'>
                      <Group justify='space-between' align='center' wrap='nowrap' gap='xs'>
                        <Badge size='sm' color={wine.inStock > 0 ? 'teal' : 'gray'} variant='light' tt='none'>
                          {t('wines.stock', { count: wine.inStock })}
                        </Badge>
                        {wine.avgRating != null && (
                          <Text size='xs' fw={700} className='shrink-0'>
                            ★ {formatNumber(wine.avgRating, locale)}
                          </Text>
                        )}
                      </Group>
                      {wine.avgPrice != null && (
                        <Text size='xs' c='dimmed' lineClamp={1}>
                          {t('wines.avgPrice')}: {formatMoney(wine.avgPrice, user.currency, locale)}
                        </Text>
                      )}
                    </Stack>
                  </Stack>
                </Card>
              ))}
            </SimpleGrid>
          ) : (
            <>
              <Stack gap='xs' hiddenFrom='sm'>
                {items.map((wine) => (
                  <Card
                    key={wine.id}
                    component={Link as any}
                    to='/wines/$wineId'
                    params={{ wineId: wine.id }}
                    withBorder
                    padding='sm'
                    radius='md'
                    style={{ textDecoration: 'none', color: 'inherit' }}
                  >
                    <Stack gap={4}>
                      <Group justify='space-between' align='flex-start' wrap='nowrap' gap='xs'>
                        <Text fw={600} lineClamp={2} style={{ overflowWrap: 'anywhere' }}>
                          {wine.name}
                        </Text>
                        <Badge
                          size='sm'
                          color={wine.inStock > 0 ? 'teal' : 'gray'}
                          variant='light'
                          tt='none'
                          style={{ flexShrink: 0 }}
                        >
                          {wine.inStock}
                        </Badge>
                      </Group>
                      <Text size='xs' c='dimmed'>
                        {wineTypeLabel(wine.type, locale)} · {sweetnessLabel(wine.sweetness, locale)}
                        {wine.countryCode ? ` · ${countryName(wine.countryCode, locale)}` : ''}
                      </Text>
                      <Group justify='space-between' gap='xs' wrap='wrap'>
                        <Text size='xs' c='dimmed'>
                          {wine.minYear
                            ? wine.minYear === wine.maxYear
                              ? wine.minYear
                              : `${wine.minYear}–${wine.maxYear}`
                            : '—'}
                          {wine.volumeMl ? ` · ${wine.volumeMl} ml` : ''}
                        </Text>
                        <Text size='xs' fw={600}>
                          {wine.avgRating != null ? `★ ${formatNumber(wine.avgRating, locale)} · ` : ''}
                          {wine.avgPrice != null ? formatMoney(wine.avgPrice, user.currency, locale) : '—'}
                        </Text>
                      </Group>
                    </Stack>
                  </Card>
                ))}
              </Stack>
              <div className='hidden sm:block'>
                <HeroTable>
                  <HeroTable.ScrollContainer>
                    <HeroTable.Content aria-label={t('wines.title')} className='min-w-[720px]'>
                      <HeroTable.Header>
                        <HeroTable.Column isRowHeader>{t('wineForm.name')}</HeroTable.Column>
                        <HeroTable.Column>{t('wines.type')}</HeroTable.Column>
                        <HeroTable.Column>{t('wines.country')}</HeroTable.Column>
                        <HeroTable.Column>{t('wines.years')}</HeroTable.Column>
                        <HeroTable.Column>{t('dashboard.bottles')}</HeroTable.Column>
                        <HeroTable.Column>{t('wines.rating')}</HeroTable.Column>
                        <HeroTable.Column>{t('wines.avgPrice')}</HeroTable.Column>
                      </HeroTable.Header>
                      <HeroTable.Body>
                        {items.map((wine) => (
                          <HeroTable.Row key={wine.id} id={wine.id}>
                            <HeroTable.Cell>
                              <Anchor component={Link as any} to='/wines/$wineId' params={{ wineId: wine.id }} fw={600}>
                                {wine.name}
                              </Anchor>
                            </HeroTable.Cell>
                            <HeroTable.Cell>
                              {wineTypeLabel(wine.type, locale)} · {sweetnessLabel(wine.sweetness, locale)}
                            </HeroTable.Cell>
                            <HeroTable.Cell>
                              {wine.countryCode ? countryName(wine.countryCode, locale) : '—'}
                            </HeroTable.Cell>
                            <HeroTable.Cell>
                              {wine.minYear
                                ? wine.minYear === wine.maxYear
                                  ? wine.minYear
                                  : `${wine.minYear}–${wine.maxYear}`
                                : '—'}
                            </HeroTable.Cell>
                            <HeroTable.Cell>
                              <Badge color={wine.inStock > 0 ? 'teal' : 'gray'} variant='light' tt='none'>
                                {wine.inStock}
                              </Badge>
                            </HeroTable.Cell>
                            <HeroTable.Cell>
                              {wine.avgRating != null ? formatNumber(wine.avgRating, locale) : '—'}
                            </HeroTable.Cell>
                            <HeroTable.Cell>
                              {wine.avgPrice != null ? formatMoney(wine.avgPrice, user.currency, locale) : '—'}
                            </HeroTable.Cell>
                          </HeroTable.Row>
                        ))}
                      </HeroTable.Body>
                    </HeroTable.Content>
                  </HeroTable.ScrollContainer>
                </HeroTable>
              </div>
            </>
          )}
        </>
      )}
      <AddWineChoiceModal opened={addWineOpen} onClose={() => setAddWineOpen(false)} />
    </Stack>
  );
}
