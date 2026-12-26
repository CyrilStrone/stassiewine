# Agent Instructions — StassieWine

## Источник истины

- Бизнес-логика: `docs/business-logic.md`. При изменении поведения обновляйте документ и тесты.
- Архитектура и принятые решения: `docs/architecture.md`.
- Деплой и эксплуатация: `docs/deployment.md` (общие инструкции по Docker/Coolify, env, volume). Реальные домены, IP, UUID ресурсов, email администратора и прочие персональные данные в репозиторий не коммитить — хранить в локальном `docs/*.local.md` (в `.gitignore`) или в password manager.
- Важные технические данные (стек, структура, ограничения, env, volume) должны жить в документах, а не только в чате; секреты и персональная инфраструктура — только вне git.

## Стек и ограничения

- pnpm workspaces, три пакета: `lib-contracts`, `app-backend`, `app-frontend`. Не добавляйте лишние workspace-пакеты без необходимости.
- Frontend: **TanStack Router (SPA, file-based)** + Vite + **HeroUI v3 + Tailwind CSS v4**. Не использовать React Router и TanStack Start.
- Все UI-компоненты, тема, токены и палитра — из HeroUI v3 + Tailwind CSS v4. Основной цвет (`primaryColor`), стиль темы (`themePreset`) и режим темы (`auto` / `light` / `dark`) настраиваются в профиле и применяются мгновенно. Не вводить собственную дизайн-систему.
- Карточки: `Card` — единственный контейнер-поверхность для секций и плиток; `Paper` удалён. Не вкладывать `Card` в `Card` (проверяет `pnpm cards:check`): вложенные списки/плитки/строки — обычные `div`/`button`, строки разделяются `divide-y` или отступами.
- Шрифт любых полей ввода (`input`, `textarea`, `select` и обёрток HeroUI: Select, Autocomplete, TagsInput, DateInput, NumberInput, PasswordInput) — не меньше **16px**: иначе iOS Safari зумит страницу при фокусе. Правило закреплено в `styles.css`.
- Иконки, favicon и тексты — по правилам forever-wedding:
  - импорт `lucide-react` только в `workspaces/app-frontend/src/components/ui/icon/index.ts`, остальные файлы берут иконки оттуда (`pnpm icons:check`);
  - favicon/PWA-иконки и `manifest.webmanifest` генерируются из `public/assets/icons/icon.svg` плагином `pluginUpdateIcons` из `@jenesei-software/jenesei-plugin-vite` в `workspaces/app-frontend/vite.config.ts` при `vite build` (`pnpm build`); иконки и favicon прозрачные, фон только в manifest (`background_color`), а `apple-touch-icon` 180×180 — с непрозрачным фоном для iOS;
  - тексты интерфейса только в `src/locales/ru.json` и `src/locales/en.json` (эталон — `en.json`), без inline `{ ru, en }` в компонентах; паритет ключей проверяет `pnpm locales:check`;
  - новые ключи добавлять сразу в обе локали, подписи типов/сладости/статусов брать из локалей (не дублировать словари в коде).
- Backend: Fastify + `better-sqlite3` + SQL-миграции в `src/db/index.ts`. Без NestJS, Prisma, Redis и очередей.
- Один деплоимый контейнер: Fastify раздаёт API, фото и собранный SPA. В production один реплика (SQLite на локальном volume `/data`).
- Регистрация закрыта: пользователей создаёт только администратор. Чужие коллекции недоступны даже администратору.
- Валюта — только формат/символ, без конвертации.
- AI ничего не меняет молча: распознавание и заметки — черновики/отдельные AI-поля, сохраняет пользователь. Без ключа AI-функции недоступны и показывают подсказку.
- Фото приватные, отдаются только владельцу через `/api/photos/:id/file`.
- Штрихкод не уникален: поиск возвращает все совпадения.

## UI и дизайн

- Перед изменением или редизайном интерфейса загружайте проектные скиллы:
  - `.agents/skills/frontend-design/SKILL.md` — осмысленный визуальный язык, типографика, иерархия и отказ от шаблонных решений;
  - `.agents/skills/ui-consistency/SKILL.md` — повторяющиеся элементы делаются через общий компонент/вариант, без копирования разметки.
- После правок UI проверяйте страницу в браузере со скриншотом (десктоп и мобильная ширина) и критикуйте результат до завершения.

## Команды

```powershell
corepack pnpm install
corepack pnpm dev
corepack pnpm build
corepack pnpm check   # Biome + typecheck + Vitest
```

Запускайте `corepack pnpm check` перед завершением изменений. Для точечной проверки используйте `pnpm --filter @stassiewine/backend test` и `pnpm --filter @stassiewine/frontend build` (Vite заодно перегенерирует `src/routeTree.gen.ts`).

## Правила кода

- Идентификаторы, timestamp-ы и проверки владельца — на сервере; фронтенд не является границей безопасности.
- Доменные операции с бутылками, полками, удалением и историей выполнять в транзакциях.
- Не обходить уникальность ячейки и не писать «временные» обходные пути.
- Общие DTO/схемы и enum-ы — в `@stassiewine/contracts`, импорт между workspace только по имени пакета.
- Секреты и ключи не коммитить; ключ AI шифруется `APP_ENCRYPTION_KEY` / `SESSION_SECRET`.
