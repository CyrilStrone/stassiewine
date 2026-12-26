import { Table as HeroTable } from '@heroui/react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createFileRoute } from '@tanstack/react-router';
import { Alert, Badge, Button, Card, Group, Modal, PasswordInput, SimpleGrid, Stack, Text, TextInput } from '@ui/core';
import { type FormEvent, useState } from 'react';
import { AdaptiveSelect } from '../components/AdaptiveSelect';
import { InfoTile } from '../components/InfoTile';
import { PageHeader } from '../components/PageHeader';
import { UsersPageSkeleton } from '../components/PageSkeletons';
import { KeyRound, Plus, UserCheck, UserX } from '../components/ui/icon';
import { get, patch, post } from '../lib/api';
import { formatDate } from '../lib/format';
import { useI18n } from '../lib/i18n';
import { useMe } from '../lib/queries';
import type { User } from '../lib/types';
import { showError, showSuccess } from '../lib/ui';

export const Route = createFileRoute('/_app/settings/users')({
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
  const roleOptions = [
    { value: 'user', label: t('settings.role.user') },
    { value: 'admin', label: t('settings.role.admin') },
  ];

  return (
    <Stack gap='lg'>
      <PageHeader
        title={t('settings.admin')}
        description={t('settings.usersHint')}
        back={{ to: '/settings/appearance', label: t('settings.title') }}
        actions={[
          {
            key: 'create',
            label: t('settings.addUser'),
            icon: <Plus size={18} />,
            primary: true,
            variant: 'filled',
            onClick: () => setCreateOpened(true),
          },
        ]}
      />

      {users.isLoading && <UsersPageSkeleton />}
      {users.isError && <Alert color='red'>{t('errors.generic')}</Alert>}

      {list.length > 0 && (
        <>
          <Stack gap='sm' hiddenFrom='sm'>
            {list.map((user) => {
              const isSelf = user.id === me.id;
              return (
                <Card key={user.id} withBorder p='md' radius='md'>
                  <Stack gap='sm'>
                    <Group justify='space-between' align='flex-start' wrap='nowrap' gap='xs'>
                      <Stack gap={2} miw={0} style={{ flex: 1 }}>
                        <Text fw={600} style={{ overflowWrap: 'anywhere' }}>
                          {user.email}
                        </Text>
                        <Text size='xs' c='dimmed'>
                          {formatDate(user.createdAt.slice(0, 10), locale)}
                        </Text>
                      </Stack>
                      <Badge
                        color={user.isActive ? 'teal' : 'gray'}
                        variant='light'
                        tt='none'
                        style={{ flexShrink: 0 }}
                      >
                        {user.isActive ? t('settings.active') : t('settings.inactive')}
                      </Badge>
                    </Group>
                    <SimpleGrid cols={2} spacing='sm'>
                      <InfoTile
                        label={t('settings.role')}
                        value={
                          <AdaptiveSelect
                            size='xs'
                            data={roleOptions}
                            value={user.role}
                            onChange={(value) =>
                              value &&
                              value !== user.role &&
                              updateUser.mutate({ id: user.id, payload: { role: value } })
                            }
                            disabled={isSelf || updateUser.isPending}
                            allowDeselect={false}
                            mt={2}
                          />
                        }
                      />
                      <InfoTile
                        label={`${t('common.language')} · ${t('settings.currency')}`}
                        value={`${user.locale} · ${user.currency}`}
                      />
                    </SimpleGrid>
                    <SimpleGrid cols={2} spacing='xs'>
                      <Button
                        size='xs'
                        variant='light'
                        leftSection={user.isActive ? <UserX size={14} /> : <UserCheck size={14} />}
                        disabled={isSelf}
                        onClick={() => updateUser.mutate({ id: user.id, payload: { isActive: !user.isActive } })}
                      >
                        {user.isActive ? t('settings.deactivate') : t('settings.activate')}
                      </Button>
                      <Button
                        size='xs'
                        variant='light'
                        leftSection={<KeyRound size={14} />}
                        onClick={() => {
                          setResetTarget(user);
                          setResetPassword('');
                        }}
                      >
                        {t('settings.resetPassword')}
                      </Button>
                    </SimpleGrid>
                  </Stack>
                </Card>
              );
            })}
          </Stack>

          <div className='hidden sm:block'>
            <HeroTable>
              <HeroTable.ScrollContainer>
                <HeroTable.Content aria-label={t('settings.admin')} className='min-w-[780px]'>
                  <HeroTable.Header>
                    <HeroTable.Column isRowHeader>{t('settings.email')}</HeroTable.Column>
                    <HeroTable.Column>{t('settings.role')}</HeroTable.Column>
                    <HeroTable.Column>{t('settings.status')}</HeroTable.Column>
                    <HeroTable.Column>{t('common.language')}</HeroTable.Column>
                    <HeroTable.Column>{t('settings.currency')}</HeroTable.Column>
                    <HeroTable.Column>{t('common.actions')}</HeroTable.Column>
                  </HeroTable.Header>
                  <HeroTable.Body>
                    {list.map((user) => {
                      const isSelf = user.id === me.id;
                      return (
                        <HeroTable.Row key={user.id} id={user.id}>
                          <HeroTable.Cell>
                            <Stack gap={0}>
                              <Text fw={600}>{user.email}</Text>
                              <Text size='xs' c='dimmed'>
                                {formatDate(user.createdAt.slice(0, 10), locale)}
                              </Text>
                            </Stack>
                          </HeroTable.Cell>
                          <HeroTable.Cell>
                            <AdaptiveSelect
                              size='xs'
                              w={160}
                              data={roleOptions}
                              value={user.role}
                              onChange={(value) =>
                                value &&
                                value !== user.role &&
                                updateUser.mutate({ id: user.id, payload: { role: value } })
                              }
                              disabled={isSelf || updateUser.isPending}
                              allowDeselect={false}
                            />
                          </HeroTable.Cell>
                          <HeroTable.Cell>
                            <Badge color={user.isActive ? 'teal' : 'gray'} variant='light' tt='none'>
                              {user.isActive ? t('settings.active') : t('settings.inactive')}
                            </Badge>
                          </HeroTable.Cell>
                          <HeroTable.Cell>{user.locale}</HeroTable.Cell>
                          <HeroTable.Cell>{user.currency}</HeroTable.Cell>
                          <HeroTable.Cell>
                            <Group gap={6} wrap='nowrap'>
                              <Button
                                size='xs'
                                variant='light'
                                leftSection={user.isActive ? <UserX size={14} /> : <UserCheck size={14} />}
                                disabled={isSelf}
                                onClick={() =>
                                  updateUser.mutate({ id: user.id, payload: { isActive: !user.isActive } })
                                }
                              >
                                {user.isActive ? t('settings.deactivate') : t('settings.activate')}
                              </Button>
                              <Button
                                size='xs'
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
                          </HeroTable.Cell>
                        </HeroTable.Row>
                      );
                    })}
                  </HeroTable.Body>
                </HeroTable.Content>
              </HeroTable.ScrollContainer>
            </HeroTable>
          </div>
        </>
      )}

      <Modal opened={createOpened} onClose={() => setCreateOpened(false)} title={t('settings.addUser')} size='md'>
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
            <AdaptiveSelect
              label={t('settings.role')}
              data={roleOptions}
              value={createForm.role}
              onChange={(value) => setCreateForm({ ...createForm, role: (value ?? 'user') as 'user' | 'admin' })}
              allowDeselect={false}
            />
            <SimpleGrid cols={2} spacing='xs'>
              <Button variant='default' onClick={() => setCreateOpened(false)} fullWidth>
                {t('common.cancel')}
              </Button>
              <Button
                type='submit'
                loading={createUser.isPending}
                disabled={!createForm.email.trim() || createForm.password.length < 8}
                fullWidth
              >
                {t('common.create')}
              </Button>
            </SimpleGrid>
          </Stack>
        </form>
      </Modal>

      <Modal
        opened={resetTarget !== null}
        onClose={() => setResetTarget(null)}
        title={`${t('settings.resetPassword')} · ${resetTarget?.email ?? ''}`}
        size='md'
      >
        <Stack>
          <PasswordInput
            label={t('settings.newPasswordPrompt')}
            value={resetPassword}
            onChange={(event) => setResetPassword(event.currentTarget.value)}
          />
          <SimpleGrid cols={2} spacing='xs'>
            <Button variant='default' onClick={() => setResetTarget(null)} fullWidth>
              {t('common.cancel')}
            </Button>
            <Button
              loading={resetUserPassword.isPending}
              disabled={resetPassword.length < 8}
              onClick={() => resetUserPassword.mutate()}
              fullWidth
            >
              {t('common.save')}
            </Button>
          </SimpleGrid>
        </Stack>
      </Modal>
    </Stack>
  );
}
