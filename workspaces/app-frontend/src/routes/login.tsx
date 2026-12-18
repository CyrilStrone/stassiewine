import {
  Alert,
  Anchor,
  Button,
  Center,
  Container,
  Paper,
  PasswordInput,
  Stack,
  Text,
  TextInput,
  Title,
} from '@mantine/core';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { createFileRoute, Navigate, useNavigate } from '@tanstack/react-router';
import { type FormEvent, useState } from 'react';
import { AdaptiveSelect } from '../components/AdaptiveSelect';
import { ApiError, post } from '../lib/api';
import { useI18n } from '../lib/i18n';
import { ME_QUERY_KEY, useMe } from '../lib/queries';
import type { User } from '../lib/types';

export const Route = createFileRoute('/login')({
  component: LoginPage,
});

function LoginPage() {
  const { t, locale, setLocale } = useI18n();
  const me = useMe();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const login = useMutation({
    mutationFn: (input: { email: string; password: string }) => post<{ user: User }>('/api/auth/login', input),
    onSuccess: async (result) => {
      queryClient.setQueryData(ME_QUERY_KEY, result.user);
      await navigate({ to: '/' });
    },
  });

  if (me.data) return <Navigate to='/' replace />;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    login.mutate({ email, password });
  };

  const errorText =
    login.error instanceof ApiError
      ? login.error.code === 'UNAUTHORIZED'
        ? t('auth.invalid')
        : login.error.message
      : login.error
        ? t('errors.network')
        : null;

  return (
    <Center mih='100vh' bg='var(--mantine-color-body)' p='md'>
      <Container size={420} w='100%'>
        <Stack gap='lg'>
          <Stack gap={4} align='center'>
            <Title order={1}>StassieWine</Title>
            <Text c='dimmed'>{t('auth.subtitle')}</Text>
          </Stack>
          <Paper withBorder shadow='md' p='xl' radius='md'>
            <form onSubmit={submit}>
              <Stack>
                <Title order={3}>{t('auth.title')}</Title>
                {errorText && <Alert color='red'>{errorText}</Alert>}
                <TextInput
                  label={t('auth.email')}
                  type='email'
                  required
                  autoComplete='username'
                  value={email}
                  onChange={(event) => setEmail(event.currentTarget.value)}
                />
                <PasswordInput
                  label={t('auth.password')}
                  required
                  autoComplete='current-password'
                  value={password}
                  onChange={(event) => setPassword(event.currentTarget.value)}
                />
                <Button type='submit' loading={login.isPending} fullWidth>
                  {t('auth.submit')}
                </Button>
                <AdaptiveSelect
                  label={t('common.language')}
                  value={locale}
                  onChange={(value) => value && setLocale(value as 'ru' | 'en')}
                  data={[
                    { value: 'ru', label: t('language.ru') },
                    { value: 'en', label: t('language.en') },
                  ]}
                  allowDeselect={false}
                />
                <Text size='xs' c='dimmed'>
                  {t('auth.closed')}
                </Text>
                <Anchor component='a' href='/api/health' target='_blank' size='xs' c='dimmed' ta='center'>
                  API health
                </Anchor>
              </Stack>
            </form>
          </Paper>
        </Stack>
      </Container>
    </Center>
  );
}
