import {
  Alert,
  Badge,
  Button,
  Card,
  Group,
  Loader,
  Modal,
  PasswordInput,
  Select,
  Stack,
  Table,
  Text,
  TextInput,
  Title,
} from '@mantine/core';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createFileRoute } from '@tanstack/react-router';
import { type FormEvent, useState } from 'react';
import { KeyRound, Plus, UserCheck, UserX } from '../components/ui/icon';
import { get, patch, post } from '../lib/api';
import { formatDate } from '../lib/format';
import { useI18n } from '../lib/i18n';
import { useMe } from '../lib/queries';
import type { User } from '../lib/types';
import { showError, showSuccess } from '../lib/ui';

export const Route = createFileRoute('/_app/admin/users')({
  component: AdminUsersPage,
});

function AdminUsersPage() {
  const { t, locale } = useI18n();
  const me = useMe().data!;
  const queryClient = useQueryClient();
  const [createOpened, setCreateOpened] = useState(false);
  const [createForm, setCreateForm] = useState({ email: '', password: '', role: 'user' as 'user' | 'admin' });
  const [resetTarget, setResetTarget] = useState<User | null>(null);
  const [resetPassword, setResetPassword] = useState('');

  const users = useQuery({
    queryKey: ['admin-users'],
    queryFn: () => get<{ users: User[] }>('/api/admin/users').then((result) => result.users),
    enabled: me.role === 'admin',
  });

  const updateUser = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Record<string, unknown> }) =>
      patch<{ user: User }>(`/api/admin/users/${id}`, payload),
    onSuccess: async () => {
      showSuccess(t('settings.userUpdated'));
      await queryClient.invalidateQueries({ queryKey: ['admin-users'] });
    },
    onError: (error) => showError(error, t('errors.generic')),
  });

  const createUser = useMutation({
    mutationFn: () => post('/api/admin/users', createForm),
    onSuccess: async () => {
      showSuccess(t('settings.userCreated'));
      setCreateOpened(false);
      setCreateForm({ email: '', password: '', role: 'user' });
      await queryClient.invalidateQueries({ queryKey: ['admin-users'] });
    },
    onError: (error) => showError(error, t('errors.generic')),
  });

  const resetUserPassword = useMutation({
    mutationFn: () => patch(`/api/admin/users/${resetTarget?.id}`, { password: resetPassword }),
    onSuccess: async () => {
      showSuccess(t('settings.userUpdated'));
      setResetTarget(null);
      setResetPassword('');
      await queryClient.invalidateQueries({ queryKey: ['admin-users'] });
    },
    onError: (error) => showError(error, t('errors.generic')),
  });

  if (me.role !== 'admin') {
    return <Alert color='red'>{t('errors.generic')}</Alert>;
  }

  const submitCreate = (event: FormEvent) => {
    event.preventDefault();
    createUser.mutate();
  };

  const list = users.data ?? [];

  return (
    <Stack gap='lg'>
      <Group justify='space-between' align='center' wrap='wrap'>
        <Stack gap={2}>
          <Title order={2}>{t('settings.admin')}</Title>
          <Text size='sm' c='dimmed'>
            {t('settings.usersHint')}
          </Text>
        </Stack>
        <Button leftSection={<Plus size={16} />} onClick={() => setCreateOpened(true)}>
          {t('settings.addUser')}
        </Button>
      </Group>

      {users.isLoading && (
        <Group justify='center' p='xl'>
          <Loader />
        </Group>
      )}
      {users.isError && <Alert color='red'>{t('errors.generic')}</Alert>}
      {list.length > 0 && (
        <Card withBorder padding='md' radius='md'>
          <Table.ScrollContainer minWidth={760}>
            <Table striped highlightOnHover withTableBorder>
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>{t('settings.email')}</Table.Th>
                  <Table.Th>{t('settings.role')}</Table.Th>
                  <Table.Th>{t('settings.status')}</Table.Th>
                  <Table.Th>{t('common.language')}</Table.Th>
                  <Table.Th>{t('settings.currency')}</Table.Th>
                  <Table.Th>{t('common.actions')}</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {list.map((user) => {
                  const isSelf = user.id === me.id;
                  return (
                    <Table.Tr key={user.id}>
                      <Table.Td>
                        <Stack gap={0}>
                          <Text fw={600}>{user.email}</Text>
                          <Text size='xs' c='dimmed'>
                            {formatDate(user.createdAt, locale)}
                          </Text>
                        </Stack>
                      </Table.Td>
                      <Table.Td>
                        <Select
                          size='xs'
                          w={160}
                          data={[
                            { value: 'user', label: t('settings.role.user') },
                            { value: 'admin', label: t('settings.role.admin') },
                          ]}
                          value={user.role}
                          onChange={(value) =>
                            value && value !== user.role && updateUser.mutate({ id: user.id, payload: { role: value } })
                          }
                          disabled={isSelf || updateUser.isPending}
                          allowDeselect={false}
                        />
                      </Table.Td>
                      <Table.Td>
                        <Badge color={user.isActive ? 'teal' : 'gray'} variant='light'>
                          {user.isActive ? t('settings.active') : t('settings.inactive')}
                        </Badge>
                      </Table.Td>
                      <Table.Td>{user.locale}</Table.Td>
                      <Table.Td>{user.currency}</Table.Td>
                      <Table.Td>
                        <Group gap={6} wrap='nowrap'>
                          <Button
                            size='compact-xs'
                            variant='light'
                            leftSection={user.isActive ? <UserX size={14} /> : <UserCheck size={14} />}
                            disabled={isSelf}
                            onClick={() => updateUser.mutate({ id: user.id, payload: { isActive: !user.isActive } })}
                          >
                            {user.isActive ? t('settings.deactivate') : t('settings.activate')}
                          </Button>
                          <Button
                            size='compact-xs'
                            variant='light'
                            leftSection={<KeyRound size={14} />}
                            onClick={() => {
                              setResetTarget(user);
                              setResetPassword('');
                            }}
                          >
                            {t('settings.resetPassword')}
                          </Button>
                        </Group>
                      </Table.Td>
                    </Table.Tr>
                  );
                })}
              </Table.Tbody>
            </Table>
          </Table.ScrollContainer>
        </Card>
      )}

      <Modal opened={createOpened} onClose={() => setCreateOpened(false)} title={t('settings.addUser')}>
        <form onSubmit={submitCreate}>
          <Stack>
            <TextInput
              label={t('settings.email')}
              type='email'
              required
              value={createForm.email}
              onChange={(event) => setCreateForm({ ...createForm, email: event.currentTarget.value })}
            />
            <PasswordInput
              label={t('settings.password')}
              required
              minLength={8}
              value={createForm.password}
              onChange={(event) => setCreateForm({ ...createForm, password: event.currentTarget.value })}
            />
            <Select
              label={t('settings.role')}
              data={[
                { value: 'user', label: t('settings.role.user') },
                { value: 'admin', label: t('settings.role.admin') },
              ]}
              value={createForm.role}
              onChange={(value) => setCreateForm({ ...createForm, role: (value ?? 'user') as 'user' | 'admin' })}
              allowDeselect={false}
            />
            <Group justify='flex-end'>
              <Button variant='default' onClick={() => setCreateOpened(false)}>
                {t('common.cancel')}
              </Button>
              <Button type='submit' loading={createUser.isPending}>
                {t('common.create')}
              </Button>
            </Group>
          </Stack>
        </form>
      </Modal>

      <Modal
        opened={resetTarget !== null}
        onClose={() => setResetTarget(null)}
        title={`${t('settings.resetPassword')} · ${resetTarget?.email ?? ''}`}
      >
        <Stack>
          <PasswordInput
            label={t('settings.newPasswordPrompt')}
            value={resetPassword}
            onChange={(event) => setResetPassword(event.currentTarget.value)}
          />
          <Group justify='flex-end'>
            <Button variant='default' onClick={() => setResetTarget(null)}>
              {t('common.cancel')}
            </Button>
            <Button
              loading={resetUserPassword.isPending}
              disabled={resetPassword.length < 8}
              onClick={() => resetUserPassword.mutate()}
            >
              {t('common.save')}
            </Button>
          </Group>
        </Stack>
      </Modal>
    </Stack>
  );
}
