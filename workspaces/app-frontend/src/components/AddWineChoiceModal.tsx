import { useNavigate } from '@tanstack/react-router';
import { Button, Group, Modal, Stack } from '@ui/core';
import type { ReactNode } from 'react';
import { useI18n } from '../lib/i18n';
import { ChevronRight, Sparkles, Wine } from './ui/icon';

interface AddWineChoiceModalProps {
  opened: boolean;
  onClose: () => void;
}

interface ChoiceOptionProps {
  icon: ReactNode;
  title: string;
  hint: string;
  onClick: () => void;
}

function ChoiceOption({ icon, title, hint, onClick }: ChoiceOptionProps) {
  return (
    <button
      type='button'
      onClick={onClick}
      className='group flex w-full cursor-pointer items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3.5 text-left transition hover:border-[var(--accent)] hover:bg-[var(--accent-soft)]'
    >
      <span className='flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] transition group-hover:bg-[var(--surface)]'>
        {icon}
      </span>
      <span className='flex min-w-0 flex-1 flex-col gap-0.5'>
        <span className='text-sm font-semibold text-[var(--foreground)]'>{title}</span>
        <span className='text-xs leading-snug text-[var(--muted)]'>{hint}</span>
      </span>
      <ChevronRight
        size={18}
        className='shrink-0 text-[var(--muted)] transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--accent)]'
      />
    </button>
  );
}

/** Единая точка добавления вина: выбор между ручной формой и распознаванием с AI. */
export function AddWineChoiceModal({ opened, onClose }: AddWineChoiceModalProps) {
  const { t } = useI18n();
  const navigate = useNavigate();

  const go = (to: '/wines/new' | '/wines/import') => {
    onClose();
    void navigate({ to });
  };

  return (
    <Modal opened={opened} onClose={onClose} title={t('addWine.title')} size='sm'>
      <Stack gap='sm'>
        <ChoiceOption
          icon={<Wine size={20} />}
          title={t('addWine.manual')}
          hint={t('addWine.manualHint')}
          onClick={() => go('/wines/new')}
        />
        <ChoiceOption
          icon={<Sparkles size={20} />}
          title={t('addWine.ai')}
          hint={t('addWine.aiHint')}
          onClick={() => go('/wines/import')}
        />
        <Group justify='flex-end'>
          <Button variant='default' onClick={onClose}>
            {t('common.cancel')}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}
