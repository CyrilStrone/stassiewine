import { Button, PasswordInput, SimpleGrid } from '@mantine/core';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { type FormEvent, useState } from 'react';
import { post } from '../../lib/api';
import { useI18n } from '../../lib/i18n';
import { ME_QUERY_KEY } from '../../lib/queries';
import { showError, showSuccess } from '../../lib/ui';
import { Shield } from '../ui/icon';
import { SettingsSection } from './SettingsSection';

export function SecuritySettings() {
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const changePassword = useMutation({
    mutationFn: () => post('/api/auth/password', { currentPassword, newPassword }),
    onSuccess: async () => {
      showSuccess(t('settings.passwordChanged'));
      queryClient.setQueryData(ME_QUERY_KEY, null);
      await navigate({ to: '/login' });
    },
    onError: (error) => showError(error, t('errors.generic')),
  });

  return (
    <SettingsSection icon={<Shield size={20} />} title={t('settings.security')}>
      <form
        onSubmit={(event: FormEvent) => {
          event.preventDefault();
          changePassword.mutate();
        }}
      >
        <SimpleGrid cols={{ base: 1, sm: 2 }} spacing='sm'>
          <PasswordInput
            label={t('settings.currentPassword')}
            required
            autoComplete='current-password'
            value={currentPassword}
            onChange={(event) => setCurrentPassword(event.currentTarget.value)}
          />
          <PasswordInput
            label={t('settings.newPassword')}
            required
            minLength={8}
            autoComplete='new-password'
            value={newPassword}
            onChange={(event) => setNewPassword(event.currentTarget.value)}
          />
        </SimpleGrid>
        <Button
          type='submit'
          mt='md'
          loading={changePassword.isPending}
          disabled={!currentPassword || newPassword.length < 8}
          w={{ base: '100%', xs: 'auto' }}
        >
          {t('settings.changePassword')}
        </Button>
      </form>
    </SettingsSection>
  );
}
