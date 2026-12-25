import { Badge, Button, Group, Title } from '@mantine/core';
import { useI18n } from '../lib/i18n';
import { ImagePlus } from './ui/icon';

interface PhotoSectionHeaderProps {
  count: number;
  onAdd: () => void;
}

/** Единая шапка секции фото: заголовок, количество и кнопка добавления. */
export function PhotoSectionHeader({ count, onAdd }: PhotoSectionHeaderProps) {
  const { t } = useI18n();
  return (
    <Group justify='space-between' align='center' wrap='wrap' gap='xs'>
      <Group gap='xs' align='center'>
        <Title order={4}>{t('wineForm.photos')}</Title>
        {count > 0 && (
          <Badge variant='light' tt='none'>
            {count}
          </Badge>
        )}
      </Group>
      <Button variant='light' size='xs' leftSection={<ImagePlus size={14} />} onClick={onAdd}>
        {t('wineDetail.addPhotos')}
      </Button>
    </Group>
  );
}
