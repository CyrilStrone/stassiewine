import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Badge, Button, Group, PasswordInput, SimpleGrid, Text, TextInput } from '@ui/core';
import { modals } from '@ui/modals';
import { useEffect, useMemo, useRef, useState } from 'react';
import { get, post, put } from '../../lib/api';
import { useI18n } from '../../lib/i18n';
import type { MessageKey } from '../../lib/messages';
import type { AiSettings as AiSettingsData } from '../../lib/types';
import { showError, showSuccess } from '../../lib/ui';
import { AdaptiveSelect } from '../AdaptiveSelect';
import { StateView } from '../StateView';
import { Bot } from '../ui/icon';
import { SearchSelect } from './SearchSelect';
import { SettingsSection } from './SettingsSection';

type AiPreset = 'openai' | 'openrouter' | 'groq' | 'ollama' | 'custom';

const AI_PRESETS: Array<{ id: AiPreset; baseUrl: string }> = [
  { id: 'openai', baseUrl: 'https://api.openai.com/v1' },
  { id: 'openrouter', baseUrl: 'https://openrouter.ai/api/v1' },
  { id: 'groq', baseUrl: 'https://api.groq.com/openai/v1' },
  { id: 'ollama', baseUrl: 'http://localhost:11434/v1' },
  { id: 'custom', baseUrl: '' },
];

function matchPreset(baseUrl: string): AiPreset {
  const normalized = baseUrl.replace(/\/+$/, '');
  return AI_PRESETS.find((preset) => preset.baseUrl === normalized)?.id ?? 'custom';
}

export function AiSettings() {
  const { t } = useI18n();
  const queryClient = useQueryClient();

  const aiSettings = useQuery({
    queryKey: ['ai-settings'],
    queryFn: () => get<{ settings: AiSettingsData }>('/api/ai/settings').then((result) => result.settings),
  });

  const [baseUrl, setBaseUrl] = useState('https://api.openai.com/v1');
  const [model, setModel] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [preset, setPreset] = useState<AiPreset>('openai');
  const [models, setModels] = useState<string[]>([]);

  const loadModels = useMutation({
    mutationFn: (input: { baseUrl: string; apiKey?: string }) => post<{ models: string[] }>('/api/ai/models', input),
    onSuccess: (result) => {
      setModels(result.models);
      showSuccess(t('settings.aiModelsLoaded', { count: result.models.length }));
    },
    onError: (error) => showError(error, t('settings.aiConnectionError')),
  });

  const autoLoaded = useRef(false);
  useEffect(() => {
    if (!aiSettings.data) return;
    setBaseUrl(aiSettings.data.baseUrl);
    setModel(aiSettings.data.model);
    setPreset(matchPreset(aiSettings.data.baseUrl));
    setApiKey('');
    if (!autoLoaded.current && aiSettings.data.configured) {
      autoLoaded.current = true;
      loadModels.mutate({ baseUrl: aiSettings.data.baseUrl });
    }
  }, [aiSettings.data]);

  const changeBaseUrl = (value: string) => {
    setBaseUrl(value);
    setModels([]);
    loadModels.reset();
  };

  const selectPreset = (value: AiPreset) => {
    setPreset(value);
    if (value === 'custom') {
      setBaseUrl('');
      setModels([]);
      loadModels.reset();
      return;
    }
    const next = AI_PRESETS.find((item) => item.id === value);
    if (!next) return;
    setBaseUrl(next.baseUrl);
    setModel('');
    setModels([]);
    loadModels.reset();
  };

  const modelOptions = useMemo(() => {
    const list = models.length > 0 ? models : model ? [model] : [];
    const all = model && !list.includes(model) ? [model, ...list] : list;
    return all.map((value) => ({ value, label: value }));
  }, [models, model]);

  const saveAi = useMutation({
    mutationFn: (apiKeyOverride?: string) => {
      const payload: { baseUrl: string; model: string; apiKey?: string } = {
        baseUrl: baseUrl.trim(),
        model: model.trim(),
      };
      if (apiKeyOverride !== undefined) payload.apiKey = apiKeyOverride;
      else if (apiKey.trim()) payload.apiKey = apiKey.trim();
      return put<{ settings: AiSettingsData }>('/api/ai/settings', payload);
    },
    onSuccess: async (_result, apiKeyOverride) => {
      showSuccess(t('settings.aiSaved'));
      setApiKey('');
      if (apiKeyOverride === '') setModels([]);
      await queryClient.invalidateQueries({ queryKey: ['ai-settings'] });
    },
    onError: (error) => showError(error, t('errors.generic')),
  });

  const aiDirty = Boolean(
    aiSettings.data &&
      (baseUrl.trim() !== aiSettings.data.baseUrl.trim() ||
        model.trim() !== aiSettings.data.model.trim() ||
        apiKey.trim().length > 0),
  );
  const hasKey = Boolean(aiSettings.data?.hasKey);
  const canLoadModels = Boolean(baseUrl.trim() && (apiKey.trim() || hasKey));
  const canSave = Boolean(aiDirty && baseUrl.trim() && model.trim() && (apiKey.trim() || hasKey));
  const hasUserKey = Boolean(aiSettings.data?.hasKey && aiSettings.data.source === 'user');

  const confirmClearKey = () => {
    modals.openConfirmModal({
      title: t('settings.aiClearKey'),
      children: <Text size='sm'>{t('settings.aiClearKeyConfirm')}</Text>,
      labels: { confirm: t('settings.aiClearKey'), cancel: t('common.cancel') },
      confirmProps: { color: 'red', variant: 'light' },
      onConfirm: () => saveAi.mutate(''),
    });
  };

  return (
    <SettingsSection
      icon={<Bot size={20} />}
      title={t('settings.ai')}
      badge={
        aiSettings.data && (
          <Badge color={aiSettings.data.configured ? 'teal' : 'gray'} variant='light' tt='none'>
            {aiSettings.data.configured ? t('settings.aiConfigured') : t('settings.aiNotConfigured')}
          </Badge>
        )
      }
    >
      {aiSettings.isLoading && (
        <StateView contained={false} compact loading icon={<Bot size={22} />} title={t('common.loading')} />
      )}

      {aiSettings.data && (
        <>
          <SimpleGrid cols={{ base: 1, sm: 2 }} spacing='sm'>
            <AdaptiveSelect
              label={t('settings.aiPreset')}
              data={AI_PRESETS.map((item) => ({
                value: item.id,
                label: t(`settings.aiPreset.${item.id}` as MessageKey),
              }))}
              value={preset}
              onChange={(value) => value && selectPreset(value as AiPreset)}
              allowDeselect={false}
            />
            <PasswordInput
              label={t('settings.aiKey')}
              placeholder={hasKey ? t('settings.aiKeySaved') : 'sk-...'}
              value={apiKey}
              onChange={(event) => {
                setApiKey(event.currentTarget.value);
                loadModels.reset();
              }}
            />
            {preset === 'custom' && (
              <TextInput
                label={t('settings.aiBaseUrl')}
                placeholder='https://api.openai.com/v1'
                value={baseUrl}
                onChange={(event) => changeBaseUrl(event.currentTarget.value)}
                style={{ gridColumn: '1 / -1' }}
              />
            )}
            <SearchSelect
              label={t('settings.aiModel')}
              options={modelOptions}
              value={model || null}
              disabled={loadModels.isPending || models.length === 0}
              placeholder={loadModels.isPending ? t('settings.aiLoadingModels') : t('settings.aiModelPlaceholder')}
              searchPlaceholder={t('settings.aiModelSearch')}
              nothingFoundMessage={t('common.none')}
              onChange={(value) => setModel(value)}
              style={{ gridColumn: '1 / -1' }}
            />
          </SimpleGrid>

          {loadModels.isError && (
            <Alert color='red' variant='light' title={t('settings.aiConnectionError')}>
              {loadModels.error instanceof Error ? loadModels.error.message : t('settings.aiConnectionError')}
            </Alert>
          )}

          <Group gap='xs' w='100%'>
            <Button
              variant='light'
              loading={loadModels.isPending}
              disabled={!canLoadModels}
              onClick={() =>
                loadModels.mutate({
                  baseUrl: baseUrl.trim(),
                  ...(apiKey.trim() ? { apiKey: apiKey.trim() } : {}),
                })
              }
              w={{ base: '100%', xs: 'auto' }}
            >
              {loadModels.isPending ? t('settings.aiLoadingModels') : t('settings.aiLoadModels')}
            </Button>
            <Button
              loading={saveAi.isPending}
              disabled={!canSave || saveAi.isPending}
              onClick={() => saveAi.mutate()}
              w={{ base: '100%', xs: 'auto' }}
            >
              {t('settings.saveAi')}
            </Button>
            {hasUserKey && (
              <Button
                variant='light'
                color='red'
                disabled={saveAi.isPending}
                onClick={confirmClearKey}
                w={{ base: '100%', xs: 'auto' }}
              >
                {t('settings.aiClearKey')}
              </Button>
            )}
          </Group>
        </>
      )}
    </SettingsSection>
  );
}
