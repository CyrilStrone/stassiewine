import { Button, Modal, Stack, Text } from '@mantine/core';
import { useNavigate } from '@tanstack/react-router';
import { useI18n } from '../lib/i18n';
import { Sparkles, Wine } from './ui/icon';

interface AddWineChoiceModalProps {
  opened: boolean;
  onClose: () => void;
}

/** Единая точка добавления вина: выбор между ручной формой и распознаванием с AI. */
export function AddWineChoiceModal({ opened, onClose }: AddWineChoiceModalProps) {
  const { t } = useI18n();
  const navigate = useNavigate();

  const go = (to: '/wines/new' | '/import') => {
    onClose();
    void navigate({ to });
  };

  return (
    <Modal opened={opened} onClose={onClose} title={t('addWine.title')} size='md'>
      <Stack gap='sm'>
        <Button
          variant='light'
          size='lg'
          h='auto'
          py='md'
          fullWidth
          justify='flex-start'
          leftSection={<Wine size={20} />}
          onClick={() => go('/wines/new')}
        >
          <Stack gap={2} align='flex-start'>
            <Text fw={600} size='sm'>
              {t('addWine.manual')}
            </Text>
            <Text size='xs' c='dimmed' fw={400} ta='left' style={{ whiteSpace: 'normal' }}>
              {t('addWine.manualHint')}
            </Text>
          </Stack>
        </Button>
        <Button
          variant='light'
          size='lg'
          h='auto'
          py='md'
          fullWidth
          justify='flex-start'
          leftSection={<Sparkles size={20} />}
          onClick={() => go('/import')}
        >
          <Stack gap={2} align='flex-start'>
            <Text fw={600} size='sm'>
              {t('addWine.ai')}
            </Text>
            <Text size='xs' c='dimmed' fw={400} ta='left' style={{ whiteSpace: 'normal' }}>
              {t('addWine.aiHint')}
            </Text>
          </Stack>
        </Button>
        <Button variant='subtle' onClick={onClose} fullWidth>
          {t('common.cancel')}
        </Button>
      </Stack>
    </Modal>
  );
}
