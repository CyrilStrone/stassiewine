import type { Currency, Locale, PrimaryColor, SettingsInput, ThemeMode, ThemePreset } from '@stassiewine/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { put } from '../../lib/api';
import { useI18n } from '../../lib/i18n';
import { ME_QUERY_KEY, useMe, writeCachedAppearance } from '../../lib/queries';
import type { User } from '../../lib/types';
import { showError } from '../../lib/ui';

export function settingsPayload(user: User, patch: Partial<SettingsInput> = {}): SettingsInput {
  return {
    locale: (patch.locale ?? user.locale) as Locale,
    currency: (patch.currency ?? user.currency) as Currency,
    gridColumns: patch.gridColumns !== undefined ? patch.gridColumns : user.gridColumns,
    compactList: patch.compactList ?? user.compactList,
    theme: (patch.theme ?? user.theme) as ThemeMode,
    primaryColor: (patch.primaryColor ?? user.primaryColor) as PrimaryColor,
    themePreset: (patch.themePreset ?? user.themePreset) as ThemePreset,
    remindersEnabled: patch.remindersEnabled ?? user.remindersEnabled,
    notifyEmail: patch.notifyEmail !== undefined ? patch.notifyEmail : user.notifyEmail,
    timezone: patch.timezone ?? user.timezone,
  };
}

/**
 * Общая логика сохранения настроек пользователя.
 * Интерфейсные настройки применяются сразу (оптимистично), а ошибка откатывает изменение и показывает уведомление.
 */
export function useSettings() {
  const { t, setLocale } = useI18n();
  const queryClient = useQueryClient();
  const me = useMe();
  const user = me.data!;

  const saveSettings = useMutation({
    mutationFn: (payload: SettingsInput) => put<{ user: User }>('/api/settings', payload),
    onSuccess: (result) => {
      queryClient.setQueryData(ME_QUERY_KEY, result.user);
      writeCachedAppearance(result.user);
      setLocale(result.user.locale);
    },
    onError: (error) => showError(error, t('errors.generic')),
  });

  const currentUser = () => queryClient.getQueryData<User | null>(ME_QUERY_KEY) ?? user;

  const apply = (patch: Partial<SettingsInput>) => {
    const previous = currentUser();
    const payload = settingsPayload(previous, patch);
    const optimistic = { ...previous, ...payload } as User;
    queryClient.setQueryData(ME_QUERY_KEY, optimistic);
    writeCachedAppearance(optimistic);
    if (patch.locale) setLocale(patch.locale);
    saveSettings.mutate(payload, {
      onError: () => {
        queryClient.setQueryData(ME_QUERY_KEY, previous);
        writeCachedAppearance(previous);
        setLocale(previous.locale);
      },
    });
  };

  const applyAsync = async (patch: Partial<SettingsInput>) => {
    const previous = currentUser();
    const payload = settingsPayload(previous, patch);
    const optimistic = { ...previous, ...payload } as User;
    queryClient.setQueryData(ME_QUERY_KEY, optimistic);
    writeCachedAppearance(optimistic);
    try {
      const result = await saveSettings.mutateAsync(payload);
      return result.user;
    } catch (error) {
      queryClient.setQueryData(ME_QUERY_KEY, previous);
      writeCachedAppearance(previous);
      throw error;
    }
  };

  const savePatch = (patch: Partial<SettingsInput>) => saveSettings.mutateAsync(settingsPayload(currentUser(), patch));

  return { user, apply, applyAsync, savePatch, isSaving: saveSettings.isPending };
}
