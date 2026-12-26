import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createFileRoute, Link } from '@tanstack/react-router';
import { Alert, Badge, Button, Card, Group, SimpleGrid, Stack, Text, TextInput, Title } from '@ui/core';
import { BrowserMultiFormatReader } from '@zxing/browser';
import { type FormEvent, useEffect, useRef, useState } from 'react';
import { PageHeader } from '../components/PageHeader';
import { ScanMatchesSkeleton } from '../components/PageSkeletons';
import { StateView } from '../components/StateView';
import { Camera, CameraOff, Plus, ScanLine, Search } from '../components/ui/icon';
import { get, post } from '../lib/api';
import { countryName } from '../lib/countries';
import { sweetnessLabel, wineTypeLabel } from '../lib/format';
import { useI18n } from '../lib/i18n';
import type { BarcodeMatch } from '../lib/types';
import { showError, showSuccess } from '../lib/ui';

export const Route = createFileRoute('/_app/wines/scan')({
  component: ScanPage,
});

function ScanPage() {
  const { t, locale } = useI18n();
  const queryClient = useQueryClient();
  const [input, setInput] = useState('');
  const [queryCode, setQueryCode] = useState('');
  const [scanning, setScanning] = useState(false);
  const [cameraError, setCameraError] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const controlsRef = useRef<{ stop: () => void } | null>(null);
  const lastScannedRef = useRef<{ code: string; at: number } | null>(null);

  const matches = useQuery({
    queryKey: ['barcode', queryCode],
    queryFn: () =>
      get<{ matches: BarcodeMatch[] }>(`/api/barcodes/${encodeURIComponent(queryCode)}`).then(
        (result) => result.matches,
      ),
    enabled: queryCode.length > 0,
  });

  const addBottle = useMutation({
    mutationFn: (vintageId: string) =>
      post('/api/bottles', {
        vintageId,
        shelfId: null,
        rowIndex: null,
        colIndex: null,
        purchasePrice: null,
        drinkUntil: null,
      }),
    onSuccess: async () => {
      showSuccess(t('scan.added'));
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['barcode', queryCode] }),
        queryClient.invalidateQueries({ queryKey: ['wines'] }),
        queryClient.invalidateQueries({ queryKey: ['wine'] }),
        queryClient.invalidateQueries({ queryKey: ['bottles'] }),
        queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
        queryClient.invalidateQueries({ queryKey: ['shelves'] }),
      ]);
    },
    onError: (error) => showError(error, t('errors.generic')),
  });

  const stopCamera = () => {
    controlsRef.current?.stop();
    controlsRef.current = null;
    setScanning(false);
  };

  useEffect(() => () => stopCamera(), []);

  const runLookup = (raw: string) => {
    const code = raw.trim();
    if (!code) return;
    setInput(code);
    setQueryCode(code);
  };

  const startCamera = async () => {
    setCameraError(false);
    const video = videoRef.current;
    if (!video) return;
    try {
      setScanning(true);
      const reader = new BrowserMultiFormatReader();
      const controls = await reader.decodeFromVideoDevice(undefined, video, (result) => {
        if (!result) return;
        const text = result.getText();
        const now = Date.now();
        if (lastScannedRef.current && lastScannedRef.current.code === text && now - lastScannedRef.current.at < 1500)
          return;
        lastScannedRef.current = { code: text, at: now };
        runLookup(text);
        stopCamera();
      });
      controlsRef.current = controls;
    } catch {
      setCameraError(true);
      setScanning(false);
    }
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    runLookup(input);
  };

  const list = matches.data ?? [];

  return (
    <Stack gap='lg' w='100%'>
      <PageHeader title={t('scan.title')} back={{ to: '/wines', label: t('common.back') }} />

      <Card withBorder p={{ base: 'md', sm: 'lg' }} radius='md'>
        <Stack gap='md'>
          <form onSubmit={submit}>
            <Stack gap='sm'>
              <TextInput
                label={t('scan.manual')}
                placeholder={t('scan.placeholder')}
                value={input}
                onChange={(event) => setInput(event.currentTarget.value)}
                size='md'
              />
              <SimpleGrid cols={{ base: 1, xs: 2 }} spacing='xs'>
                <Button type='submit' leftSection={<Search size={16} />} fullWidth>
                  {t('scan.search')}
                </Button>
                {scanning ? (
                  <Button
                    variant='light'
                    color='red'
                    leftSection={<CameraOff size={16} />}
                    onClick={stopCamera}
                    fullWidth
                  >
                    {t('scan.stopCamera')}
                  </Button>
                ) : (
                  <Button
                    variant='light'
                    leftSection={<Camera size={16} />}
                    onClick={() => void startCamera()}
                    fullWidth
                  >
                    {t('scan.startCamera')}
                  </Button>
                )}
              </SimpleGrid>
            </Stack>
          </form>

          <video
            ref={videoRef}
            muted
            playsInline
            style={{
              width: '100%',
              maxWidth: 420,
              borderRadius: 8,
              display: scanning ? 'block' : 'none',
              background: '#000',
            }}
          />
          {scanning && (
            <Text size='sm' c='dimmed'>
              {t('scan.cameraHint')}
            </Text>
          )}
          {cameraError && <Alert color='red'>{t('scan.cameraError')}</Alert>}
        </Stack>
      </Card>

      {queryCode && matches.isLoading && <ScanMatchesSkeleton />}
      {queryCode && matches.isError && <Alert color='red'>{t('errors.generic')}</Alert>}
      {queryCode && matches.data && list.length === 0 && (
        <StateView
          compact
          icon={<ScanLine size={24} />}
          title={t('scan.notFound')}
          description={t('scan.notFoundHint')}
          actions={
            <Button
              component={Link as any}
              to='/wines/new'
              search={{ barcode: queryCode }}
              leftSection={<Plus size={16} />}
            >
              {t('scan.createWithBarcode')}
            </Button>
          }
        />
      )}
      {list.length > 0 && (
        <Stack gap='sm'>
          <Group gap='xs'>
            <Title order={4}>{t('scan.matches', { count: list.length })}</Title>
            {list.length > 1 && <Badge color='orange'>{t('scan.choose')}</Badge>}
          </Group>
          {list.map((match) => (
            <Card key={match.vintageId} withBorder padding='lg' radius='md'>
              <Group justify='space-between' align='flex-start' wrap='wrap'>
                <Stack gap={4}>
                  <Title order={4}>
                    {match.wineName} · {match.year}
                  </Title>
                  <Group gap='xs' wrap='wrap'>
                    <Badge variant='light'>{wineTypeLabel(match.wineType, locale)}</Badge>
                    <Badge variant='outline'>{sweetnessLabel(match.wineSweetness, locale)}</Badge>
                    {match.countryCode && <Badge variant='outline'>{countryName(match.countryCode, locale)}</Badge>}
                    <Badge color={match.inStock > 0 ? 'teal' : 'gray'} variant='light'>
                      {t('wines.stock', { count: match.inStock })}
                    </Badge>
                  </Group>
                </Stack>
                <Group gap='xs'>
                  <Button
                    leftSection={<Plus size={16} />}
                    loading={addBottle.isPending}
                    onClick={() => addBottle.mutate(match.vintageId)}
                  >
                    {t('scan.addBottle')}
                  </Button>
                  <Button component={Link as any} to='/wines/$wineId' params={{ wineId: match.wineId }} variant='light'>
                    {t('scan.openWine')}
                  </Button>
                </Group>
              </Group>
            </Card>
          ))}
        </Stack>
      )}
    </Stack>
  );
}
