# StassieWine

Личная коллекция вин: вина → винтажи → бутылки, полки и ячейки, история, справочники, AI-помощник, штрихкоды, напоминания и карта стран.

Домен: **https://stassiewine.jenesei.ru** (Coolify, сервер Fluttershy).

## Документация

- [docs/business-logic.md](docs/business-logic.md) — предметная область и правила, источник истины.
- [docs/architecture.md](docs/architecture.md) — стек, структура pnpm, модель данных, API и ключевые решения.
- [docs/deployment.md](docs/deployment.md) — Coolify, DNS, переменные окружения, volume, backup/restore.
- [AGENTS.md](AGENTS.md) — правила для агентов и разработчиков.

## Стек

- **Монорепозиторий:** pnpm workspaces (`workspaces/lib-contracts`, `workspaces/app-backend`, `workspaces/app-frontend`).
- **Frontend:** React 19 + Vite + **TanStack Router** (SPA, file-based routes) + **Mantine 10** (все компоненты, тема и токены; светлая/тёмная тема автоматически, стиль темы и основной цвет Mantine настраиваются в профиле) + TanStack Query + Mantine Form + Zod.
- **Backend:** Fastify 5 + `better-sqlite3` (SQLite WAL) + SQL-миграции при старте + Zod + sharp + nodemailer.
- **Деплой:** один Docker-образ, один процесс Node, постоянный volume `/data` (SQLite + загруженные фото).

Без React Router, TanStack Start, NestJS, Prisma, Redis, Storybook и отдельных frontend/backend-контейнеров.

## Быстрый старт

Требования: Node.js 24+, pnpm 10 (через `corepack`).

```powershell
corepack pnpm install
corepack pnpm dev
```

- Frontend (Vite): http://localhost:5173
- Backend (Fastify): http://localhost:4000
- Локальные данные: `workspaces/app-backend/.data/` (или `DATA_DIR` из `.env`).
- При первом запуске создаётся администратор из `ADMIN_EMAIL` / `ADMIN_PASSWORD` (по умолчанию `admin@stassiewine.local` / `stassiewine_admin` — только для локальной разработки).

Скопируйте `.env.example` в `.env` и поменяйте секреты для реального окружения.

## Команды

```powershell
corepack pnpm dev          # backend + frontend параллельно
corepack pnpm dev:backend  # только Fastify (tsx watch)
corepack pnpm dev:frontend # только Vite
corepack pnpm build        # backend (tsup) + frontend (vite)
corepack pnpm start        # production: node workspaces/app-backend/dist/main.js
corepack pnpm test         # Vitest: доменные правила backend
corepack pnpm typecheck    # tsc во всех workspace
corepack pnpm lint:check   # Biome
corepack pnpm icons:generate # favicon/PWA-иконки и manifest из assets/icons/icon.svg
corepack pnpm icons:check  # иконки + запрет прямого импорта lucide-react вне ui/icon
corepack pnpm locales:check # паритет ru.json и en.json
corepack pnpm check        # lint + icons + locales + typecheck + test
```

## Первый вход и пользователи

Регистрация закрыта. Первый администратор создаётся из env только если таблица пользователей пуста. Дальше администратор создаёт пользователей в разделе **Пользователи**; у каждого пользователя своя изолированная коллекция, справочники, полки, история и настройки.

## Настройки пользователя

- Язык интерфейса: русский / English (мгновенно).
- Валюта отображения: RUB / USD / EUR (формат и символ, без конвертации).
- Тема Mantine: автоматически (как в системе) / светлая / тёмная.
- Стиль темы Mantine 10: классическая, тёплая, холодная или с оттенком акцента (нейтральные оттенки, фон и скругления).
- Основной цвет Mantine: 12 встроенных палитр (`red`, `pink`, `grape`, …), применяется мгновенно.
- Колонок вин в ряд (авто или 1–6), компактный вид списка.
- Напоминания: включение, email, часовой пояс.
- AI-помощник: OpenAI-совместимый `baseUrl`, модель, API-ключ (хранится зашифрованным на сервере).
- Смена пароля.
