import type { PhotoKind } from '@stassiewine/contracts';
import { ActionIcon, AspectRatio, Button, FileButton, Group, Image, Modal, SimpleGrid, Stack, Text } from '@ui/core';
import { useEffect, useState } from 'react';
import { photoKindLabel } from '../lib/format';
import { useI18n } from '../lib/i18n';
import { AdaptiveSelect } from './AdaptiveSelect';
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
  const { t, locale } = useI18n();
  const [kind, setKind] = useState<PhotoKind>(kinds[0] ?? 'face');
  const [files, setFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!opened) return;
    setKind(kinds[0] ?? 'face');
    setFiles([]);
    setBusy(false);
  }, [opened, kinds]);

  useEffect(() => {
    const urls = files.map((file) => URL.createObjectURL(file));
    setPreviews(urls);
    return () => {
      for (const url of urls) URL.revokeObjectURL(url);
    };
  }, [files]);

  const close = () => {
    if (!busy) onClose();
  };

  const submit = async () => {
    if (files.length === 0 || busy) return;
    setBusy(true);
    try {
      await onAdd(files.map((file) => ({ file, kind })));
      onClose();
    } catch {
      // Ошибку показывает вызывающий компонент; модалка остаётся открытой.
    } finally {
      setBusy(false);
    }
  };

  const kindOptions = kinds.map((item) => ({ value: item, label: photoKindLabel(item, locale) }));

  return (
    <Modal opened={opened} onClose={close} title={t('wineDetail.addPhotos')} size='md' closeOnClickOutside={!busy}>
      <Stack>
        <SimpleGrid cols={{ base: 1, xs: 2 }} spacing='sm' style={{ alignItems: 'end' }}>
          <AdaptiveSelect
            label={t('wineDetail.photoKind')}
            data={kindOptions}
            value={kind}
            onChange={(value) => value && setKind(value as PhotoKind)}
            allowDeselect={false}
            disabled={kindOptions.length <= 1}
          />
          <FileButton
            multiple
            accept='image/*'
            onChange={(selected) => {
              if (selected.length > 0) setFiles((current) => [...current, ...selected].slice(0, 20));
            }}
          >
            {(props) => (
              <Button {...props} variant='light' leftSection={<ImagePlus size={16} />} fullWidth>
                {t('wineDetail.choosePhotos')}
              </Button>
            )}
          </FileButton>
        </SimpleGrid>
        {files.length > 0 && (
          <Text size='xs' c='dimmed'>
            {t('wineDetail.photosSelected', { count: files.length })}
          </Text>
        )}

        {files.length > 0 && (
          <SimpleGrid cols={3} spacing='xs'>
            {files.map((file, index) => (
              <div key={`${file.name}-${file.size}-${index}`} style={{ position: 'relative' }}>
                <AspectRatio ratio={1}>
                  <Image src={previews[index]} alt={file.name} radius='sm' fit='cover' />
                </AspectRatio>
                <ActionIcon
                  size='sm'
                  color='red'
                  variant='light'
                  pos='absolute'
                  top={6}
                  right={6}
                  onClick={() => setFiles((current) => current.filter((_, i) => i !== index))}
                  aria-label={t('common.delete')}
                >
                  <Trash2 size={14} />
                </ActionIcon>
              </div>
            ))}
          </SimpleGrid>
        )}

        <Group justify='flex-end' gap='xs'>
          <Button variant='default' onClick={close} disabled={busy}>
            {t('common.cancel')}
          </Button>
          <Button loading={busy} disabled={files.length === 0} onClick={() => void submit()}>
            {t('common.add')}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}
