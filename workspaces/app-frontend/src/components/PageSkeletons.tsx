import { Table as HeroTable, Skeleton } from '@heroui/react';
import { AspectRatio, Card, Grid, Group, SimpleGrid, Stack } from '@ui/core';
import { Fragment } from 'react';
import { useI18n } from '../lib/i18n';
import type { ShelfListItem } from '../lib/types';
import { BackButton } from './BackButton';

function WineGridCardSkeleton() {
  return (
    <Card withBorder padding={0} style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
      <AspectRatio ratio={16 / 9}>
        <Skeleton className='absolute inset-0 rounded-none' />
      </AspectRatio>
      <Stack gap='sm' p='md' style={{ flex: 1 }}>
        <Stack gap={4}>
          <Skeleton className='h-5 w-3/4 rounded-md' />
          <Skeleton className='h-4 w-1/2 rounded-md' />
        </Stack>
        <Group gap={4} wrap='wrap'>
          <Skeleton className='h-5 w-16 rounded-full' />
          <Skeleton className='h-5 w-20 rounded-full' />
        </Group>
        <Stack gap='xs' mt='auto' pt='xs' className='border-t border-[var(--border)]'>
          <Group justify='space-between' align='center' wrap='nowrap' gap='xs'>
            <Skeleton className='h-5 w-24 rounded-full' />
            <Skeleton className='h-4 w-8 rounded-md' />
          </Group>
          <Skeleton className='h-4 w-2/3 rounded-md' />
        </Stack>
      </Stack>
    </Card>
  );
}

function WineListCardSkeleton() {
  return (
    <Card withBorder padding='sm'>
      <Stack gap={4}>
        <Group justify='space-between' align='flex-start' wrap='nowrap' gap='xs'>
          <Skeleton className='h-5 w-2/3 rounded-md' />
          <Skeleton className='h-6 w-6 shrink-0 rounded-full' />
        </Group>
        <Skeleton className='h-4 w-1/2 rounded-md' />
        <Group justify='space-between' gap='xs' wrap='wrap'>
          <Skeleton className='h-4 w-20 rounded-md' />
          <Skeleton className='h-4 w-24 rounded-md' />
        </Group>
      </Stack>
    </Card>
  );
}

export function WinesPageSkeleton({ view, columns }: { view: 'grid' | 'list'; columns: any }) {
  const { t } = useI18n();
  const gridCount = Math.max(6, Number(columns?.lg ?? 3) * 2);
  const tableHeaders = [
    t('wineForm.name'),
    t('wines.type'),
    t('wines.country'),
    t('wines.years'),
    t('dashboard.bottles'),
    t('wines.rating'),
    t('wines.avgPrice'),
  ];
  return (
    <div role='status' aria-busy='true' aria-label={t('common.loading')} className='flex flex-col gap-6'>
      <Group justify='space-between' align='center' wrap='wrap' gap='xs'>
        <Skeleton className='h-5 w-28 rounded-md' />
        <Group gap={4}>
          <Skeleton className='h-10 w-10 rounded-full' />
          <Skeleton className='h-10 w-10 rounded-full' />
        </Group>
      </Group>

      {view === 'grid' ? (
        <SimpleGrid cols={columns} spacing='md'>
          {Array.from({ length: gridCount }, (_, index) => (
            <div key={index} className={index >= 3 ? 'max-sm:hidden' : undefined}>
              <WineGridCardSkeleton />
            </div>
          ))}
        </SimpleGrid>
      ) : (
        <>
          <Stack gap='xs' hiddenFrom='sm'>
            {Array.from({ length: 4 }, (_, index) => (
              <WineListCardSkeleton key={index} />
            ))}
          </Stack>
          <div className='hidden sm:block'>
            <HeroTable>
              <HeroTable.ScrollContainer>
                <HeroTable.Content aria-label={t('common.loading')} className='min-w-[720px]'>
                  <HeroTable.Header>
                    {tableHeaders.map((label, index) => (
                      <HeroTable.Column key={label} isRowHeader={index === 0}>
                        {label}
                      </HeroTable.Column>
                    ))}
                  </HeroTable.Header>
                  <HeroTable.Body>
                    {Array.from({ length: 5 }, (_, row) => (
                      <HeroTable.Row key={`wine-skeleton-${row}`} id={`wine-skeleton-${row}`}>
                        <HeroTable.Cell>
                          <Skeleton className='h-5 w-32 rounded-md' />
                        </HeroTable.Cell>
                        <HeroTable.Cell>
                          <Skeleton className='h-5 w-24 rounded-md' />
                        </HeroTable.Cell>
                        <HeroTable.Cell>
                          <Skeleton className='h-5 w-20 rounded-md' />
                        </HeroTable.Cell>
                        <HeroTable.Cell>
                          <Skeleton className='h-5 w-12 rounded-md' />
                        </HeroTable.Cell>
                        <HeroTable.Cell>
                          <Skeleton className='h-5 w-8 rounded-full' />
                        </HeroTable.Cell>
                        <HeroTable.Cell>
                          <Skeleton className='h-5 w-8 rounded-md' />
                        </HeroTable.Cell>
                        <HeroTable.Cell>
                          <Skeleton className='h-5 w-20 rounded-md' />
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
    </div>
  );
}

function DashboardRowSkeleton({ withWrap = false }: { withWrap?: boolean }) {
  return (
    <div className='py-3 first:pt-0 last:pb-0'>
      <Group
        justify='space-between'
        align='flex-start'
        wrap={withWrap ? 'wrap' : 'nowrap'}
        gap={withWrap ? 'xs' : 'sm'}
      >
        <Stack gap={6} miw={0} style={withWrap ? { flex: '1 1 160px' } : undefined}>
          <Skeleton className='h-5 w-2/3 rounded-md' />
          <Skeleton className='h-4 w-3/4 rounded-md' />
        </Stack>
        <Skeleton className={`h-6 shrink-0 rounded-full ${withWrap ? 'w-40' : 'w-24'}`} />
      </Group>
    </div>
  );
}

export function DashboardPageSkeleton() {
  const { t } = useI18n();
  return (
    <div role='status' aria-busy='true' aria-label={t('common.loading')} className='flex flex-col gap-6'>
      <SimpleGrid cols={{ base: 2, md: 4 }} spacing='sm'>
        {Array.from({ length: 4 }, (_, index) => (
          <Card key={index} withBorder p={{ base: 'sm', sm: 'md' }} h='100%'>
            <Stack gap='xs' h='100%' justify='space-between'>
              <Group justify='space-between' align='flex-start' gap='xs' wrap='nowrap'>
                <Skeleton className='h-4 min-w-0 flex-1 rounded-md' />
                <Skeleton className='h-[34px] w-[34px] shrink-0 rounded-[10px]' />
              </Group>
              <Skeleton className='h-[22px] w-20 rounded-md sm:h-[28px]' />
            </Stack>
          </Card>
        ))}
      </SimpleGrid>

      <SimpleGrid cols={{ base: 1, xs: 2 }} spacing='sm'>
        {Array.from({ length: 2 }, (_, index) => (
          <Card key={index} withBorder p={{ base: 'sm', sm: 'md' }}>
            <Stack gap={6}>
              <Skeleton className='h-5 w-28 rounded-md' />
              <Group gap='xs' wrap='nowrap' align='center'>
                <Skeleton className='h-6 w-12 shrink-0 rounded-full' />
                <Skeleton className='h-5 w-40 rounded-md' />
              </Group>
            </Stack>
          </Card>
        ))}
      </SimpleGrid>

      <Grid gap='md'>
        <Grid.Col span={{ base: 12, lg: 7 }}>
          <Stack gap='md'>
            <Card withBorder p={{ base: 'md', sm: 'lg' }}>
              <Stack gap='sm'>
                <Group justify='space-between' align='flex-start' wrap='nowrap' gap='xs'>
                  <Stack gap={4}>
                    <Skeleton className='h-6 w-32 rounded-md' />
                    <Skeleton className='h-4 w-44 rounded-md' />
                  </Stack>
                  <Skeleton className='h-6 w-7 shrink-0 rounded-full' />
                </Group>
                <div className='divide-y divide-[var(--border)]'>
                  {Array.from({ length: 4 }, (_, index) => (
                    <DashboardRowSkeleton key={index} />
                  ))}
                </div>
              </Stack>
            </Card>

            <Card withBorder p={{ base: 'md', sm: 'lg' }}>
              <Stack gap='sm'>
                <Group justify='space-between' align='center'>
                  <Skeleton className='h-6 w-40 rounded-md' />
                  <Skeleton className='h-6 w-7 rounded-full' />
                </Group>
                <div className='divide-y divide-[var(--border)]'>
                  <DashboardRowSkeleton withWrap />
                </div>
              </Stack>
            </Card>
          </Stack>
        </Grid.Col>

        <Grid.Col span={{ base: 12, lg: 5 }}>
          <Card withBorder p={{ base: 'md', sm: 'lg' }}>
            <Stack gap='sm'>
              <Group justify='space-between' align='center'>
                <Skeleton className='h-6 w-36 rounded-md' />
                <Skeleton className='h-8 w-24 rounded-full' />
              </Group>
              <div className='divide-y divide-[var(--border)]'>
                {Array.from({ length: 6 }, (_, index) => (
                  <div key={index} className='flex items-start gap-3 py-3 first:pt-1 last:pb-1'>
                    <Skeleton className='mt-0.5 h-9 w-9 shrink-0 rounded-xl' />
                    <div className='min-w-0 flex-1'>
                      <div className='flex items-start justify-between gap-x-3'>
                        <Skeleton className='h-5 w-32 rounded-md' />
                        <Skeleton className='hidden h-4 w-24 rounded-md sm:block' />
                      </div>
                      <div className='mt-2 flex items-center gap-2'>
                        <Skeleton className='h-5 w-20 rounded-md' />
                        <Skeleton className='h-5 w-28 rounded-md' />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </Stack>
          </Card>
        </Grid.Col>
      </Grid>
    </div>
  );
}

export function ShelvesPageSkeleton() {
  const { t } = useI18n();
  return (
    <div role='status' aria-busy='true' aria-label={t('common.loading')}>
      <SimpleGrid cols={{ base: 1, sm: 2, lg: 3 }}>
        {Array.from({ length: 3 }, (_, index) => (
          <Card key={index} withBorder padding='lg'>
            <Stack gap='sm'>
              <Stack gap={2}>
                <Skeleton className='h-6 w-44 rounded-md' />
                <Group gap={4}>
                  <Skeleton className='h-3.5 w-3.5 rounded-full' />
                  <Skeleton className='h-4 w-28 rounded-md' />
                </Group>
              </Stack>
              <Skeleton className='h-4 w-3/4 rounded-md' />
              <Group gap='xs' wrap='wrap'>
                <Skeleton className='h-6 w-24 rounded-full' />
                <Skeleton className='h-6 w-20 rounded-full' />
                <Skeleton className='h-6 w-28 rounded-full' />
              </Group>
              <Skeleton className='h-2 w-full rounded-full' />
            </Stack>
          </Card>
        ))}
      </SimpleGrid>
    </div>
  );
}

export function DictionariesPageSkeleton() {
  const { t } = useI18n();
  return (
    <div role='status' aria-busy='true' aria-label={t('common.loading')} className='flex flex-col gap-2'>
      {Array.from({ length: 7 }, (_, index) => (
        <div
          key={index}
          className='flex items-center gap-3 rounded-xl px-3'
          style={{
            border: '1px solid var(--border)',
            borderRadius: 'var(--radius)',
            paddingTop: 10,
            paddingBottom: 10,
          }}
        >
          <Skeleton className='h-9 w-9 shrink-0 rounded-[10px]' />
          <div className='flex min-w-0 flex-1 flex-col gap-0.5'>
            <Skeleton className='h-5 w-40 rounded-md' />
          </div>
          <span className='flex shrink-0 items-center gap-1.5'>
            <Skeleton className='h-5 w-7 rounded-full' />
            <Skeleton className='h-4 w-4 rounded-md' />
          </span>
        </div>
      ))}
    </div>
  );
}

export function DictionaryKindSkeleton() {
  const { t } = useI18n();
  return (
    <div role='status' aria-busy='true' aria-label={t('common.loading')}>
      <Card withBorder p='xs'>
        <div className='divide-y divide-[var(--border)]'>
          {Array.from({ length: 4 }, (_, index) => (
            <div key={index} className='px-2 py-3 first:pt-1 last:pb-1'>
              <Group justify='space-between' align='flex-start' wrap='nowrap' gap='xs'>
                <Stack gap={2} miw={0} style={{ flex: 1 }}>
                  <Skeleton className='h-5 w-44 rounded-md' />
                  <Skeleton className='h-4 w-56 rounded-md' />
                </Stack>
                <Group gap={4} wrap='nowrap' style={{ flexShrink: 0 }}>
                  <Skeleton className='h-10 w-10 rounded-full' />
                  <Skeleton className='h-10 w-10 rounded-full' />
                </Group>
              </Group>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

export function MapPageSkeleton() {
  const { t } = useI18n();
  const infoTile = (key: number) => (
    <Stack key={key} gap={2} miw={0}>
      <Skeleton className='h-4 w-16 rounded-md' />
      <Skeleton className='h-5 w-10 rounded-md' />
    </Stack>
  );
  const listRow = (key: number) => (
    <div key={key} className='flex w-full items-center gap-3 rounded-xl px-3 py-2'>
      <div className='flex min-w-0 flex-1 flex-col gap-0.5'>
        <Skeleton className='h-5 w-24 rounded-md' />
        <Skeleton className='h-4 w-10 rounded-md' />
      </div>
      <Group gap={4} wrap='nowrap'>
        <Skeleton className='h-5 w-6 rounded-full' />
        <Skeleton className='h-5 w-6 rounded-full' />
      </Group>
    </div>
  );
  return (
    <div role='status' aria-busy='true' aria-label={t('common.loading')} className='flex flex-col gap-6'>
      <Card withBorder p={{ base: 'sm', sm: 'md' }}>
        <SimpleGrid cols={3} spacing='sm'>
          {[0, 1, 2].map(infoTile)}
        </SimpleGrid>
      </Card>

      <Card withBorder padding={0} style={{ overflow: 'hidden' }}>
        <AspectRatio ratio={960 / 500}>
          <Skeleton className='absolute inset-0 rounded-none' />
        </AspectRatio>
      </Card>

      <Grid gap='md'>
        <Grid.Col span={{ base: 12, lg: 5 }}>
          <Card withBorder p={{ base: 'md', sm: 'lg' }} h='100%'>
            <Stack gap='md'>
              <Group justify='space-between' align='flex-start' wrap='wrap' gap='sm'>
                <Skeleton className='h-6 w-32 rounded-md' />
                <Skeleton className='h-8 w-36 rounded-full' />
              </Group>
              <SimpleGrid cols={3} spacing='sm'>
                {[0, 1, 2].map(infoTile)}
              </SimpleGrid>
            </Stack>
          </Card>
        </Grid.Col>
        <Grid.Col span={{ base: 12, lg: 7 }}>
          <Card withBorder p='xs' h='100%'>
            <Stack gap={2}>{[0, 1].map(listRow)}</Stack>
          </Card>
        </Grid.Col>
      </Grid>
    </div>
  );
}

export function HistoryPageSkeleton() {
  const { t } = useI18n();
  return (
    <div role='status' aria-busy='true' aria-label={t('common.loading')}>
      <Card withBorder p={{ base: 'md', sm: 'lg' }}>
        <div className='flex flex-col gap-5'>
          <section>
            <Skeleton className='mb-2 h-4 w-32 rounded-md' />
            <div className='divide-y divide-[var(--border)]'>
              {Array.from({ length: 5 }, (_, index) => (
                <div key={index} className='flex items-start gap-3 py-3 first:pt-1 last:pb-1'>
                  <Skeleton className='mt-0.5 h-9 w-9 shrink-0 rounded-xl' />
                  <div className='min-w-0 flex-1'>
                    <div className='flex items-start justify-between gap-x-3 gap-y-1'>
                      <div className='flex min-w-0 flex-wrap items-baseline gap-2'>
                        <Skeleton className='h-5 w-36 rounded-md' />
                        <Skeleton className='h-4 w-8 rounded-md' />
                      </div>
                      <Skeleton className='hidden h-4 w-28 rounded-md sm:block' />
                    </div>
                    <div className='mt-2 flex flex-wrap items-center gap-2'>
                      <Skeleton className='h-5 w-24 rounded-md' />
                      <Skeleton className='h-4 w-40 rounded-md' />
                    </div>
                    <Skeleton className='mt-1 h-4 w-24 rounded-md sm:hidden' />
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      </Card>
    </div>
  );
}

export function UsersPageSkeleton() {
  const { t } = useI18n();
  const tableHeaders = [
    t('settings.email'),
    t('settings.role'),
    t('settings.status'),
    t('common.language'),
    t('settings.currency'),
    t('common.actions'),
  ];
  return (
    <div role='status' aria-busy='true' aria-label={t('common.loading')}>
      <Stack gap='sm' hiddenFrom='sm'>
        {Array.from({ length: 3 }, (_, index) => (
          <Card key={index} withBorder p='md'>
            <Stack gap='sm'>
              <Group justify='space-between' align='flex-start' wrap='nowrap' gap='xs'>
                <Stack gap={2} miw={0} style={{ flex: 1 }}>
                  <Skeleton className='h-5 w-52 rounded-md' />
                  <Skeleton className='h-4 w-24 rounded-md' />
                </Stack>
                <Skeleton className='h-6 w-16 shrink-0 rounded-full' />
              </Group>
              <SimpleGrid cols={2} spacing='sm'>
                <Stack gap={2} miw={0}>
                  <Skeleton className='h-4 w-12 rounded-md' />
                  <Skeleton className='h-9 w-full rounded-xl' />
                </Stack>
                <Stack gap={2} miw={0}>
                  <Skeleton className='h-4 w-32 rounded-md' />
                  <Skeleton className='h-5 w-16 rounded-md' />
                </Stack>
              </SimpleGrid>
              <SimpleGrid cols={2} spacing='xs'>
                <Skeleton className='h-8 w-full rounded-full' />
                <Skeleton className='h-8 w-full rounded-full' />
              </SimpleGrid>
            </Stack>
          </Card>
        ))}
      </Stack>

      <div className='hidden sm:block'>
        <HeroTable>
          <HeroTable.ScrollContainer>
            <HeroTable.Content aria-label={t('settings.admin')} className='min-w-[780px]'>
              <HeroTable.Header>
                {tableHeaders.map((label, index) => (
                  <HeroTable.Column key={label} isRowHeader={index === 0}>
                    {label}
                  </HeroTable.Column>
                ))}
              </HeroTable.Header>
              <HeroTable.Body>
                {Array.from({ length: 5 }, (_, row) => (
                  <HeroTable.Row key={`user-skeleton-${row}`} id={`user-skeleton-${row}`}>
                    <HeroTable.Cell>
                      <Stack gap={2}>
                        <Skeleton className='h-5 w-40 rounded-md' />
                        <Skeleton className='h-4 w-24 rounded-md' />
                      </Stack>
                    </HeroTable.Cell>
                    <HeroTable.Cell>
                      <Skeleton className='h-9 w-36 rounded-xl' />
                    </HeroTable.Cell>
                    <HeroTable.Cell>
                      <Skeleton className='h-6 w-16 rounded-full' />
                    </HeroTable.Cell>
                    <HeroTable.Cell>
                      <Skeleton className='h-5 w-8 rounded-md' />
                    </HeroTable.Cell>
                    <HeroTable.Cell>
                      <Skeleton className='h-5 w-10 rounded-md' />
                    </HeroTable.Cell>
                    <HeroTable.Cell>
                      <Group gap={6} wrap='nowrap'>
                        <Skeleton className='h-8 w-28 rounded-full' />
                        <Skeleton className='h-8 w-24 rounded-full' />
                      </Group>
                    </HeroTable.Cell>
                  </HeroTable.Row>
                ))}
              </HeroTable.Body>
            </HeroTable.Content>
          </HeroTable.ScrollContainer>
        </HeroTable>
      </div>
    </div>
  );
}

function DetailHeaderSkeleton({ backTo, backLabel }: { backTo: string; backLabel: string }) {
  return (
    <Stack gap='xs' w='100%'>
      <BackButton to={backTo} label={backLabel} />
      <div className='flex w-full flex-wrap items-start justify-between gap-x-4 gap-y-3'>
        <Skeleton className='h-9 w-64 max-w-[70%] rounded-md' />
        <div className='ml-auto flex shrink-0 gap-2'>
          {[0, 1].map((index) => (
            <Fragment key={index}>
              <Skeleton className='h-11 w-11 rounded-full sm:hidden' />
              <Skeleton className='hidden h-9 w-32 rounded-full sm:block' />
            </Fragment>
          ))}
        </div>
      </div>
    </Stack>
  );
}

export function WineDetailPageSkeleton() {
  const { t } = useI18n();
  return (
    <div role='status' aria-busy='true' aria-label={t('common.loading')} className='flex flex-col gap-6'>
      <DetailHeaderSkeleton backTo='/wines' backLabel={t('common.back')} />

      <Group gap={6} wrap='wrap'>
        {[64, 70, 50, 80, 72].map((width, index) => (
          <Skeleton key={index} className='h-6 rounded-full' style={{ width }} />
        ))}
      </Group>

      <Card withBorder p={{ base: 'md', sm: 'lg' }}>
        <Stack gap='md'>
          <Group justify='space-between' align='center'>
            <Skeleton className='h-6 w-24 rounded-md' />
            <Skeleton className='h-4 w-4 rounded-md' />
          </Group>
          <Stack gap='xs'>
            {[0, 1].map((index) => (
              <Group key={index} gap='sm' align='flex-start' wrap='wrap'>
                <Skeleton className='h-4 w-[130px] rounded-md' />
                <Group gap={6} wrap='wrap' style={{ flex: 1 }}>
                  <Skeleton className='h-6 w-24 rounded-full' />
                  <Skeleton className='h-6 w-20 rounded-full' />
                  <Skeleton className='h-6 w-28 rounded-full' />
                </Group>
              </Group>
            ))}
          </Stack>
          <div className='border-t border-[var(--border)]' />
          <Group gap='xl' wrap='wrap'>
            {Array.from({ length: 5 }, (_, index) => (
              <Stack key={index} gap={2} miw={0}>
                <Skeleton className='h-4 w-16 rounded-md' />
                <Skeleton className='h-5 w-10 rounded-md' />
              </Stack>
            ))}
          </Group>
        </Stack>
      </Card>

      <Stack gap='sm'>
        <Group justify='space-between' align='center'>
          <Group gap='xs' align='center'>
            <Skeleton className='h-5 w-16 rounded-md' />
            <Skeleton className='h-5 w-7 rounded-full' />
          </Group>
          <Skeleton className='h-8 w-36 rounded-full' />
        </Group>
        <Group gap='xs' wrap='wrap'>
          {Array.from({ length: 2 }, (_, index) => (
            <div
              key={index}
              className='relative w-[148px] rounded-xl border border-[var(--border)] bg-[var(--surface)] p-2'
            >
              <AspectRatio ratio={4 / 3}>
                <Skeleton className='absolute inset-0 rounded-none' />
              </AspectRatio>
              <div className='mt-1.5'>
                <Skeleton className='h-9 w-full rounded-xl' />
              </div>
            </div>
          ))}
        </Group>
      </Stack>

      <Stack gap='sm'>
        <Group justify='space-between' align='flex-start' wrap='wrap' gap='sm'>
          <Group gap='xs' align='center'>
            <Skeleton className='h-5 w-5 rounded-md' />
            <Skeleton className='h-6 w-40 rounded-md' />
          </Group>
          <Skeleton className='h-8 w-44 rounded-full' />
        </Group>
      </Stack>

      <Group justify='space-between' align='center' wrap='wrap' gap='sm'>
        <Group gap='xs' align='center'>
          <Skeleton className='h-7 w-28 rounded-md' />
          <Skeleton className='h-5 w-7 rounded-full' />
        </Group>
        <Skeleton className='h-8 w-40 rounded-full' />
      </Group>

      <Card withBorder p={{ base: 'md', sm: 'lg' }}>
        <Stack gap='md'>
          <Group justify='space-between' align='center' wrap='wrap' gap='sm'>
            <Group gap='sm' wrap='wrap' align='center'>
              <Skeleton className='h-7 w-20 rounded-md' />
              <Skeleton className='h-6 w-24 rounded-full' />
              <Skeleton className='h-6 w-20 rounded-full' />
            </Group>
            <Skeleton className='h-5 w-5 rounded-md' />
          </Group>

          <Group justify='flex-end' gap='xs' wrap='wrap'>
            <Skeleton className='h-9 w-36 rounded-full' />
            <Skeleton className='h-9 w-9 rounded-full' />
          </Group>

          <SimpleGrid cols={{ base: 2, sm: 3, lg: 5 }} spacing='xs'>
            {Array.from({ length: 5 }, (_, index) => (
              <div
                key={index}
                className={`min-w-0 rounded-xl bg-[var(--background-secondary)] px-3 py-2.5${
                  index === 4 ? ' col-span-2 sm:col-span-1' : ''
                }`}
              >
                <Stack gap={2} miw={0}>
                  <Skeleton className='h-4 w-16 rounded-md' />
                  <Skeleton className='h-5 w-12 rounded-md' />
                </Stack>
              </div>
            ))}
          </SimpleGrid>

          <div className='flex flex-wrap gap-2'>
            <Skeleton className='h-20 w-20 rounded-xl' />
            <Skeleton className='h-20 w-20 rounded-xl' />
            <Skeleton className='h-20 w-20 rounded-xl' />
          </div>

          <Stack gap='sm'>
            <Group gap='xs' align='center'>
              <Skeleton className='h-6 w-24 rounded-md' />
              <Skeleton className='h-5 w-6 rounded-full' />
            </Group>
            <div className='divide-y divide-[var(--border)]'>
              <div className='flex flex-col gap-3 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-start sm:justify-between'>
                <Stack gap={6} className='min-w-0 flex-1'>
                  <Group gap='xs' wrap='wrap' align='center'>
                    <Skeleton className='h-6 w-16 rounded-full' />
                    <Skeleton className='h-5 w-48 rounded-md' />
                  </Group>
                  <Group gap='lg' wrap='wrap'>
                    <Stack gap={2} miw={0}>
                      <Skeleton className='h-4 w-14 rounded-md' />
                      <Skeleton className='h-5 w-16 rounded-md' />
                    </Stack>
                    <Stack gap={2} miw={0}>
                      <Skeleton className='h-4 w-20 rounded-md' />
                      <Skeleton className='h-5 w-24 rounded-md' />
                    </Stack>
                  </Group>
                </Stack>
                <Group gap='xs' wrap='wrap' align='center' style={{ flexShrink: 0 }}>
                  <Skeleton className='h-8 w-20 rounded-full' />
                  <Skeleton className='h-8 w-20 rounded-full' />
                  <Skeleton className='h-8 w-8 rounded-full' />
                </Group>
              </div>
            </div>
          </Stack>

          <div className='border-t border-[var(--border)] pt-3'>
            <Skeleton className='h-4 w-36 rounded-md' />
          </div>
        </Stack>
      </Card>
    </div>
  );
}

export function ShelfDetailPageSkeleton() {
  const { t } = useI18n();
  return (
    <div role='status' aria-busy='true' aria-label={t('common.loading')} className='flex flex-col gap-6'>
      <Stack gap='xs'>
        <BackButton to='/shelves' label={t('common.back')} />
        <div className='flex w-full flex-wrap items-start justify-between gap-x-4 gap-y-3'>
          <Skeleton className='h-9 w-64 max-w-[70%] rounded-md' />
          <div className='ml-auto flex shrink-0 gap-2'>
            {[0, 1].map((index) => (
              <Fragment key={index}>
                <Skeleton className='h-11 w-11 rounded-full sm:hidden' />
                <Skeleton className='hidden h-9 w-32 rounded-full sm:block' />
              </Fragment>
            ))}
          </div>
        </div>
        <Skeleton className='h-4 w-48 rounded-md' />
      </Stack>

      <Group gap='xs' wrap='wrap'>
        <Skeleton className='h-6 w-28 rounded-full' />
        <Skeleton className='h-6 w-24 rounded-full' />
      </Group>

      <Card withBorder p={{ base: 'sm', sm: 'lg' }}>
        <Skeleton className='mb-2 h-4 w-48 rounded-md sm:hidden' />
        <div style={{ overflowX: 'auto', paddingBottom: 4 }}>
          <div
            className='shelf-grid'
            style={{
              gridTemplateColumns: 'minmax(96px, 1fr) repeat(3, minmax(112px, 1fr))',
              minWidth: 3 * 120 + 104,
            }}
          >
            <div />
            {Array.from({ length: 3 }, (_, col) => (
              <Skeleton key={`col-${col}`} className='mx-auto h-4 w-16 rounded-md' />
            ))}
            {Array.from({ length: 3 }, (_, row) => (
              <Fragment key={row}>
                <Skeleton className='my-auto h-4 w-20 rounded-md' />
                {Array.from({ length: 3 }, (_, col) => (
                  <Skeleton key={col} className='min-h-[96px] w-full rounded-xl' />
                ))}
              </Fragment>
            ))}
          </div>
        </div>
      </Card>
    </div>
  );
}

export function AiSettingsSkeleton() {
  const { t } = useI18n();
  const field = (key: number) => (
    <Stack key={key} gap='xs'>
      <Skeleton className='h-5 w-24 rounded-md' />
      <Skeleton className='h-10 w-full rounded-xl' />
    </Stack>
  );
  return (
    <div role='status' aria-busy='true' aria-label={t('common.loading')} className='flex flex-col gap-4'>
      <SimpleGrid cols={{ base: 1, sm: 2 }} spacing='sm'>
        {[0, 1].map(field)}
        <Stack gap='xs' style={{ gridColumn: '1 / -1' }}>
          <Skeleton className='h-5 w-20 rounded-md' />
          <Skeleton className='h-10 w-full rounded-xl' />
        </Stack>
      </SimpleGrid>
      <Group gap='xs' w='100%'>
        <Skeleton className='h-9 w-40 rounded-full' />
        <Skeleton className='h-9 w-28 rounded-full' />
      </Group>
    </div>
  );
}

export function ShelfCellPickerSkeleton({ shelf }: { shelf: ShelfListItem }) {
  const { t } = useI18n();
  const displayRows = shelf.transpose ? shelf.cols : shelf.rows;
  const displayCols = shelf.transpose ? shelf.rows : shelf.cols;
  return (
    <div role='status' aria-busy='true' aria-label={t('common.loading')}>
      <div style={{ overflowX: 'auto', paddingBottom: 4 }}>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: `minmax(84px, auto) repeat(${displayCols}, minmax(44px, 1fr))`,
            gap: 4,
            minWidth: displayCols * 48 + 92,
          }}
        >
          <div />
          {Array.from({ length: displayCols }, (_, col) => (
            <Skeleton key={col} className='mx-auto h-4 w-10 rounded-md' />
          ))}
          {Array.from({ length: displayRows }, (_, row) => (
            <Fragment key={row}>
              <Skeleton className='my-auto ml-1 h-4 w-12 rounded-md' />
              {Array.from({ length: displayCols }, (_, col) => (
                <Skeleton key={col} className='min-h-[44px] w-full rounded-xl' />
              ))}
            </Fragment>
          ))}
        </div>
      </div>
      <Skeleton className='mt-2 h-8 w-28 rounded-full' />
    </div>
  );
}

export function ScanMatchesSkeleton() {
  const { t } = useI18n();
  return (
    <div role='status' aria-busy='true' aria-label={t('common.loading')} className='flex flex-col gap-3'>
      <Group gap='xs'>
        <Skeleton className='h-6 w-40 rounded-md' />
      </Group>
      {Array.from({ length: 2 }, (_, index) => (
        <Card key={index} withBorder padding='lg'>
          <Group justify='space-between' align='flex-start' wrap='wrap'>
            <Stack gap={4}>
              <Skeleton className='h-6 w-48 rounded-md' />
              <Group gap='xs' wrap='wrap'>
                <Skeleton className='h-6 w-16 rounded-full' />
                <Skeleton className='h-6 w-20 rounded-full' />
                <Skeleton className='h-6 w-24 rounded-full' />
              </Group>
            </Stack>
            <Group gap='xs'>
              <Skeleton className='h-9 w-28 rounded-full' />
              <Skeleton className='h-9 w-32 rounded-full' />
            </Group>
          </Group>
        </Card>
      ))}
    </div>
  );
}

export function UnplacedBottlesSkeleton() {
  const { t } = useI18n();
  return (
    <div role='status' aria-busy='true' aria-label={t('common.loading')}>
      <Stack gap='xs'>
        <Skeleton className='h-5 w-28 rounded-md' />
        <Skeleton className='h-10 w-full rounded-xl' />
      </Stack>
    </div>
  );
}
