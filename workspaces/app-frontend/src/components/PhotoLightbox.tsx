import { ActionIcon, Group, Image, Modal, Stack, Text } from '@ui/core';
import { photoKindLabel } from '../lib/format';
import { useI18n } from '../lib/i18n';
import type { Photo } from '../lib/types';
import { ArrowLeft, ChevronRight } from './ui/icon';

interface PhotoLightboxProps {
  photos: Photo[];
  index: number | null;
  onClose: () => void;
  onIndexChange: (index: number) => void;
}

export function PhotoLightbox({ photos, index, onClose, onIndexChange }: PhotoLightboxProps) {
  const { t, locale } = useI18n();
  const photo = index != null ? photos[index] : null;

  return (
    <Modal
      opened={photo != null}
      onClose={onClose}
      size='xl'
      centered
      title={photo ? photoKindLabel(photo.kind, locale) : ''}
    >
      {photo && index != null && (
        <Stack gap='sm'>
          <div className='flex min-h-[260px] w-full items-center justify-center rounded-lg bg-[var(--background-secondary)] p-2'>
            <Image
              src={photo.url}
              alt={photoKindLabel(photo.kind, locale)}
              className='mx-auto max-h-[70vh] w-auto max-w-full rounded object-contain'
            />
          </div>
          {photos.length > 1 && (
            <Group justify='space-between' align='center'>
              <ActionIcon
                variant='light'
                size='lg'
                aria-label={t('common.previous')}
                onClick={() => onIndexChange((index - 1 + photos.length) % photos.length)}
              >
                <ArrowLeft size={18} />
              </ActionIcon>
              <Text size='xs' c='dimmed'>
                {index + 1} / {photos.length}
              </Text>
              <ActionIcon
                variant='light'
                size='lg'
                aria-label={t('common.next')}
                onClick={() => onIndexChange((index + 1) % photos.length)}
              >
                <ChevronRight size={18} />
              </ActionIcon>
            </Group>
          )}
        </Stack>
      )}
    </Modal>
  );
}
