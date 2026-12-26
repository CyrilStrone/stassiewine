import type { PhotoKind } from '@stassiewine/contracts';
import { ActionIcon, AspectRatio, Button, FileButton, Group, Image, Modal, SimpleGrid, Stack, Text } from '@ui/core';
import { useEffect, useState } from 'react';
import { useI18n } from '../lib/i18n';
import { PhotoKindSelect } from './PhotoKindSelect';
import { ImagePlus, Trash2 } from './ui/icon';

export interface SelectedPhoto {
  file: File;
  kind: PhotoKind;
}

interface AddPhotosModalProps {
  opened: boolean;
  kinds: PhotoKind[];
  onClose: () => void;
  onAdd: (photos: SelectedPhoto[]) => void | Promise<void>;
}

export function AddPhotosModal({ opened, kinds, onClose, onAdd }: AddPhotosModalProps) {
  const { t } = useI18n();
  const [kind, setKind] = useState<PhotoKind>(kinds[0] ?? 'face');
  const [photos, setPhotos] = useState<SelectedPhoto[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const kindsKey = kinds.join(',');
  const singleKind = kinds.length <= 1;

  useEffect(() => {
    if (!opened) return;
    const initialKind = (kindsKey.split(',')[0] as PhotoKind) || 'face';
    setKind(initialKind);
    setPhotos([]);
    setBusy(false);
  }, [opened, kindsKey]);

  useEffect(() => {
    const urls = photos.map((item) => URL.createObjectURL(item.file));
    setPreviews(urls);
    return () => {
      for (const url of urls) URL.revokeObjectURL(url);
    };
  }, [photos]);

  const close = () => {
    if (!busy) onClose();
  };

  const submit = async () => {
    if (photos.length === 0 || busy) return;
    setBusy(true);
    try {
      await onAdd(photos);
      onClose();
    } catch {
      // Ошибку показывает вызывающий компонент; модалка остаётся открытой.
    } finally {
      setBusy(false);
    }
  };

  const updateKind = (index: number, nextKind: PhotoKind) => {
    setPhotos((current) => current.map((item, i) => (i === index ? { ...item, kind: nextKind } : item)));
  };

  return (
    <Modal opened={opened} onClose={close} title={t('wineDetail.addPhotos')} size='md' closeOnClickOutside={!busy}>
      <Stack>
        <PhotoKindSelect
          kinds={kinds}
          value={kind}
          onChange={setKind}
          label={t('wineDetail.photoKind')}
          disabled={busy}
        />
        <FileButton
          multiple
          accept='image/*'
          onChange={(selected) => {
            if (selected.length === 0) return;
            setPhotos((current) => [...current, ...selected.map((file) => ({ file, kind }))].slice(0, 20));
          }}
        >
          {(props) => (
            <Button {...props} variant='light' leftSection={<ImagePlus size={16} />} fullWidth disabled={busy}>
              {t('wineDetail.choosePhotos')}
            </Button>
          )}
        </FileButton>
        {photos.length > 0 && (
          <Text size='xs' c='dimmed'>
            {t('wineDetail.photosSelected', { count: photos.length })}
          </Text>
        )}

        {photos.length > 0 && (
          <SimpleGrid cols={{ base: 2, sm: 4 }} spacing='xs'>
            {photos.map((item, index) => (
              <div key={`${item.file.name}-${item.file.size}-${index}`} className='flex min-w-0 flex-col gap-1.5'>
                <div className='relative'>
                  <AspectRatio ratio={1}>
                    <Image src={previews[index]} alt={item.file.name} radius='sm' fit='cover' />
                  </AspectRatio>
                  <ActionIcon
                    size='sm'
                    color='red'
                    variant='light'
                    className='!h-7 !w-7'
                    pos='absolute'
                    top={6}
                    right={6}
                    disabled={busy}
                    onClick={() => setPhotos((current) => current.filter((_, i) => i !== index))}
                    aria-label={t('common.delete')}
                  >
                    <Trash2 size={14} />
                  </ActionIcon>
                </div>
                {!singleKind && (
                  <PhotoKindSelect
                    kinds={kinds}
                    value={item.kind}
                    onChange={(nextKind) => updateKind(index, nextKind)}
                    ariaLabel={t('wineDetail.photoKind')}
                    disabled={busy}
                  />
                )}
              </div>
            ))}
          </SimpleGrid>
        )}

        <Group justify='flex-end' gap='xs'>
          <Button variant='default' onClick={close} disabled={busy}>
            {t('common.cancel')}
          </Button>
          <Button loading={busy} disabled={photos.length === 0} onClick={() => void submit()}>
            {t('common.add')}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}
