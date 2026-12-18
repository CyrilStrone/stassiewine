import en from '../locales/en.json';
import ru from '../locales/ru.json';

/**
 * Тексты интерфейса лежат только в `src/locales/<locale>.json` (правило из forever-wedding).
 * Эталон — `en.json`; паритет ключей проверяет `pnpm locales:check`.
 */
export type MessageKey = keyof typeof ru;

export const messages = { ru, en } as const;

export type LocaleMessages = Record<MessageKey, string>;
