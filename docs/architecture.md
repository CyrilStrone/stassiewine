# Архитектура StassieWine

## 1. Принцип

Максимально быстрый и функциональный монолит без лишней инфраструктуры: **один Docker-образ, один процесс Node.js, один volume `/data`**.

- Frontend: SPA на **TanStack Router** (file-based routes, Vite), компоненты/тема/токены — **HeroUI v3 + Tailwind CSS v4** (CSS-переменные темы, OKLCH-палитры).
- Backend: **Fastify 5**, SQLite через `better-sqlite3` (WAL), SQL-миграции при старте, Zod-валидация, `sharp` для фото, `nodemailer` для писем.
- Общие контракты: `@stassiewine/contracts` (Zod-схемы, enum-ы, константы).
- В production Fastify отдаёт `/api/*`, приватные фото и статический SPA из `workspaces/app-frontend/dist` (в контейнере `/app/frontend`).

Осознанно отсутствуют: React Router, TanStack Start, NestJS, Prisma/Drizzle, Redis, очереди, Storybook, SDD/OpenSpec, paraglide, отдельные контейнеры frontend/backend, S3, платёжки, аналитика и мониторинг.

## 2. Структура репозитория

```text
stassiewine/
├─ package.json / pnpm-workspace.yaml / pnpm-lock.yaml
├─ Dockerfile
├─ .env.example
├─ README.md / AGENTS.md
├─ docs/
│  ├─ business-logic.md   # предметная область (источник истины)
│  ├─ architecture.md     # этот файл
│  └─ deployment.md       # Coolify / домен / volume / backup
└─ workspaces/
   ├─ lib-contracts/      # Zod-схемы, enum-ы, DTO, форматтеры дат
   │  └─ src/index.ts
   ├─ app-backend/
   │  ├─ src/
   │  │  ├─ main.ts       # bootstrap, listen, планировщик напоминаний
   │  │  ├─ app.ts        # Fastify-приложение, все маршруты, static SPA
   │  │  ├─ env.ts        # .env + переменные окружения
   │  │  ├─ db/index.ts   # SQLite, WAL, миграции, функция contains_ci
   │  │  ├─ auth/password.ts # scrypt, сессии, AES-256-GCM для AI-ключей
   │  │  └─ services/     # users, auth, dictionaries, wines, shelves, bottles,
   │  │                   # history, photos, ai, reminders, dashboard, common
   │  └─ tests/domain.test.ts # 19 тестов бизнес-правил
   └─ app-frontend/
      ├─ vite.config.ts   # TanStack Router plugin + прокси /api → :4000
      └─ src/
         ├─ routes/       # file-based routes TanStack Router
         ├─ components/   # AppLayout, WineForm, VintageModal, BottleDialogs, ...
         └─ lib/          # api, types, i18n, messages, queries, countries, format
```

## 3. Модель данных (SQLite)

Миграции — массив SQL в `workspaces/app-backend/src/db/index.ts`, применяются при старте и в тестах; таблица `_migrations` хранит применённые.

| Таблица                   | Назначение и ключевые ограничения                                                                                                                                                                                                                                                                  |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `users`                   | Логин-email (unique), scrypt-хеш, роль `admin/user`, активность, настройки: `locale`, `currency`, `grid_columns`, `compact_list`, `theme`, `primary_color`, `theme_preset` (миграция `007_theme_preset`), `reminders_enabled`, `notify_email`, `timezone`.                                         |
| `sessions`                | Хеш токена (sha256) → user, срок действия. Cookie `sw_session` HttpOnly/SameSite=Lax/Secure при HTTPS.                                                                                                                                                                                             |
| `user_ai_settings`        | `base_url`, `model`, `api_key_enc` (AES-256-GCM).                                                                                                                                                                                                                                                  |
| `dictionaries`            | Справочники пользователя: `grape, region, appellation, vineyard, food, attribute, source`; unique `(user_id, kind, name_norm)`; доп. поля `country_code`, `region`, `website`. Справочник объёмов удалён миграцией `004_remove_volume_dictionary` — объём бутылки задаётся числом в карточке вина. |
| `wines`                   | Название, тип (9), сладость (5), объём, страна, `region_id`/`appellation_id`, заметки, `deleted_at`.                                                                                                                                                                                               |
| `wine_dictionary_links`   | Связи вина с сортами, едой, атрибутами, источниками, виноградниками.                                                                                                                                                                                                                               |
| `wine_photos`             | Приватные фото вина (4 типа) и винтажа (`vintage`), WebP + превью.                                                                                                                                                                                                                                 |
| `vintages`                | Год, ABV, штрихкод (не unique), цена, «выпить до», рейтинг 0–10, комментарий, дегустационные заметки, `deleted_at`. Unique `(wine_id, year) WHERE deleted_at IS NULL`.                                                                                                                             |
| `wine_food_suggestions`   | AI-предложения сочетаний; принимаются в справочник или удаляются.                                                                                                                                                                                                                                  |
| `shelves`                 | Название, описание, локация, `rows`, `cols`, JSON-подписи рядов/колонок, `transpose`.                                                                                                                                                                                                              |
| `bottles`                 | Принадлежит винтажу и (опционально) полке/ячейке; своя цена покупки, дата и заметка (`purchase_price`, `source_note`); статус `closed/opened/consumed/deleted`; поля открытия (`opened_at`, `open_reason`, `opened_drink_by`), `consumed_at`, `deleted_at`. Миграция `002_bottle_purchase_source`. |
| `bottle_dictionary_links` | Связи бутылки со справочником источников («Где куплено»); миграция `003_bottle_sources_dictionary` переносит старые `bottles.source` в справочник и связи.                                                                                                                                         |
| `history_events`          | Снапшоты названия вина/года/полки/ячейки + тип события + заметка. Не зависит от удаления сущностей. Миграция `008_unify_deadline_wording` приводит старые заметки к формулировке «Выпить до».                                                                                                      |
| `reminder_deliveries`     | Журнал отправок, unique `(kind, entity_id, due_date)` — защита от дублей.                                                                                                                                                                                                                          |
| `push_subscriptions`      | Push-подписки устройств (миграция `006_push_notifications`): `user_id`, unique `endpoint`, ключи `p256dh`/`auth`, `user_agent`, время последнего успеха/ошибки. При повторной подписке с того же браузера endpoint перепривязывается к актуальному пользователю.                                   |
| `app_settings`            | Внутренние настройки сервера (например, автосгенерированные VAPID-ключи push), переживают рестарт на volume `/data`.                                                                                                                                                                               |

### Ключевые инварианты

- **Наличие** = бутылки `closed` или `opened`. «Запас»/закрытые = только `closed`; открытые учитываются отдельно.
- Частичный уникальный индекс `bottle_active_cell_uq` на `(shelf_id,row_index,col_index)` для активных бутылок + проверка в сервисе → `409 CELL_OCCUPIED`.
- Одна бутылка в ячейке; перемещение в занятую ячейку отклоняется. Открытие/выпивание/удаление освобождают ячейку.
- Массовое добавление занимает только доступные свободные ячейки; если мест меньше — возвращает `{requested, created}`.
- Цена бутылки = `purchase_price ?? vintage.price`.
- Средняя цена винтажа = среднее по значениям: собственная цена винтажа (если задана) + эффективные цены всех неудалённых бутылок винтажа (включая выпитые, исключая удалённые).
- Средняя цена вина = среднее средних цен его винтажей. Средний рейтинг вина = среднее рейтингов винтажей.
- Мягкое удаление бутылки/винтажа/вина: активные бутылки переводятся в `deleted`, пишутся события `bottle_deleted`, `vintage_deleted`, `wine_deleted` со снапшотами; история остаётся.
- Нельзя удалить последнюю полку. При удалении полки активные бутылки снимаются с сетки, пишется `bottle_moved`.
- Удаление словаря: связи с винами удаляются каскадно, `region_id/appellation_id` обнуляются (`ON DELETE SET NULL`).
- Штрихкод не уникален; `GET /api/barcodes/:code` возвращает все совпадения.
- Все запросы данных ограничены `user_id` текущей сессии. Администратор не видит коллекции пользователей.

## 4. Backend API (кратко)

Все маршруты под `/api`, JSON; ошибки в формате `{ "error": { "code", "message", "details" } }`.

- **Auth:** `POST /auth/login` (rate limit 20/мин), `POST /auth/logout`, `GET /auth/me`, `POST /auth/password`.
- **Settings:** `PUT /settings` (язык, валюта, тема, цвет, сетка, напоминания, email, timezone).
- **Push:** `GET /push/status` (VAPID public key, число подписок пользователя и `emailConfigured` — настроен ли SMTP), `POST /push/subscriptions` (сохранить/обновить подписку устройства), `DELETE /push/subscriptions` (удалить подписку по `endpoint` или все подписки пользователя), `POST /push/test` (тестовое уведомление; `400`, если подписок нет).
- **Admin:** `GET/POST /admin/users`, `PATCH /admin/users/:id`, `POST /admin/reminders/run`.
- **Dictionaries:** `GET/POST /dictionaries`, `PATCH/DELETE /dictionaries/:id`.
- **Wines:** `GET/POST /wines`, `GET/PUT/DELETE /wines/:id`, `POST /wines/:id/vintages`, `PUT/DELETE /vintages/:id`, фото: `POST /wines/:id/photos?kind=`, `POST /vintages/:id/photos`, `GET /photos/:id/file`, `DELETE /photos/:id`.
- **Bottles:** `GET /bottles/unplaced?shelfId=` (бутылки без места для постановки в ячейку), `POST /bottles`, `POST /bottles/bulk`, `PATCH /bottles/:id`, `PATCH /bottles/:id/location`, `POST /bottles/:id/open`, `POST /bottles/:id/consume`, `POST /bottles/:id/cancel-open`, `DELETE /bottles/:id`.
- **Shelves:** `GET/POST /shelves`, `GET/PUT/DELETE /shelves/:id`.
- **Прочее:** `GET /history`, `GET /dashboard`, `GET /map-data`, `GET /barcodes/:code`, `GET /health`.
- **AI:** `GET/PUT /ai/settings`, `POST /ai/models` (список моделей провайдера для проверки подключения), `POST /ai/autofill` (multipart: `query` и/или до 4 фото → веб-поиск → черновик), `POST /ai/recognize` (алиас autofill), `POST /wines/:id/ai/food-pairings`, `DELETE /food-suggestions/:id`, `POST /food-suggestions/:id/accept`.

### Фильтры списка вин

`GET /api/wines` принимает: `search, availability (in_stock|out_of_stock), type, country, grape, food, attribute, abvMin, abvMax, ratingMin, priceMin, priceMax, year, sort (new|name|drink_until|avg_price|rating|vintage)`. Поиск по названию регистронезависим для кириллицы через кастомную SQLite-функцию `contains_ci`.

### Безопасность

- Пароли: `crypto.scrypt` + случайная соль, сравнение `timingSafeEqual`.
- Сессии: случайный токен в cookie, в БД только sha256-хеш; срок 30 дней.
- Мутации с заголовком `Origin` проверяются на совпадение с `APP_ORIGIN`.
- AI-ключ шифруется AES-256-GCM ключом из `APP_ENCRYPTION_KEY` (fallback — sha256 от `SESSION_SECRET`).
- Фото: лимит 25 МБ, пережимаются `sharp` в WebP (1600px) и превью (400px), хранятся в `UPLOAD_DIR/photos/<userId>/`, отдаются только владельцу. В форме создания/редактирования вина (`WineForm`) можно сразу выбрать фото (тип `face`/`back`/`front_label`/`back_label`), количество бутылок первого винтажа и цену покупки за бутылку; после создания вина фото и бутылки сохраняются через существующие API. В интерфейсе цена вводится только как цена покупки бутылки (при создании вина или в диалоге добавления бутылок, включая несколько); поле `vintages.price` остаётся в API/БД как fallback.
- Закрытая регистрация: публичного маршрута регистрации нет.

## 5. AI-помощник

- OpenAI-совместимый API (`POST {baseUrl}/chat/completions`), настройки per-user; если ключ не задан, используется глобальный fallback из `AI_BASE_URL/AI_MODEL/AI_API_KEY`.
- Без конфигурации маршруты возвращают `400 AI_NOT_CONFIGURED`, интерфейс показывает подсказку и ссылку в настройки.
- **Настройки AI (как в english-coach):** пресеты провайдеров (OpenAI, OpenRouter, Groq, Ollama/LM Studio, свой URL), кнопка «Проверить подключение» → `POST /api/ai/models` загружает список моделей в `Autocomplete`, ключ шифруется на сервере; ошибки подключения показываются inline.
- **Распознавание вина (`/wines/import`, вариант «Распознать с AI» в модалке «Добавить вино»; отдельного пункта меню нет):**
  1. Пользователь вводит название/винтаж/регион и/или прикладывает до 4 фото этикетки.
  2. Если есть фото — vision-вызов извлекает видимые поля этикетки (изображение сжимается до 1200px JPEG). Ошибка/невалидный JSON vision-этапа не роняет сценарий: используются пустые данные этикетки.
  3. Сервер выполняет **веб-поиск**: DuckDuckGo HTML (`html.duckduckgo.com`), при неудаче — Wikipedia API; читает до 3 найденных страниц (таймаут 10–12 с, лимит размера, защита от SSRF/приватных адресов), формирует контекст с заголовками, сниппетами и выдержками.
  4. Финальный вызов модели с контекстом возвращает структурированный черновик (вино, винтаж, `usedSources`, `missingFields`); сервер нормализует enum-ы, ISO2-страну, числа и даты, оставляет только URL из результатов поиска, ищет дубликаты по **своей** коллекции пользователя в SQLite (по названию/похожести и по штрихкоду винтажа). Внешняя база вин не используется.
  5. Результат показывается для проверки: поля, источники, пропущенные поля. Если найдено существующее вино, можно «Добавить в …»: обновить вино и винтаж (пустые поля AI не перезаписывают существующие), создать/обновить винтаж с годом из черновика и добавить указанное количество бутылок (0 — без бутылок), или «Завести отдельное вино» через мастер `/wines/new`. Для нового вина черновик переносится в мастер. Во время запроса показывается полноэкранный HeroUI-оверлей.
- **Распознавание фото** использует тот же конвейер (`/api/ai/autofill` с файлами) и обогащает данные из сети.
- **Сочетания с едой:** возвращаются JSON-массивом, сохраняются как предложения; пользователь принимает (добавляется в справочник `food` и связи вина) или удаляет.
- Провайдер вызывается с таймаутом 60 секунд; ошибки провайдера → `502 AI_PROVIDER_ERROR` / `AI_BAD_RESPONSE` без утечки ключа.

## 6. Напоминания и push-уведомления

- **Web Push (основной канал):** сервис `src/services/push.ts` на `web-push`. VAPID-ключи берутся из `VAPID_PUBLIC_KEY`/`VAPID_PRIVATE_KEY`/`VAPID_SUBJECT`, а если не заданы — один раз генерируются и сохраняются в `app_settings` (на volume `/data`). Каждое устройство хранит подписку в `push_subscriptions`. При отправке push-сервис шлёт зашифрованный JSON `{ title, body, url, tag }`; service worker `public/sw.js` показывает уведомление и по клику открывает/фокусирует приложение. Ответы push-сервиса `404/410` удаляют протухшую подписку, прочие ошибки помечаются `last_failure_at`.
- **UI:** в настройках переключатель «Push-уведомления» запрашивает разрешение браузера, подписывает устройство и сохраняет подписку на сервере (одновременно `reminders_enabled = 1`), выключение отписывает браузер, удаляет подписки пользователя и ставит `reminders_enabled = 0`. Кнопка «Проверить уведомление» вызывает `POST /api/push/test`. На неустановленном iPhone (Safari-вкладка) вместо переключателя показывается подсказка добавить приложение на экран «Домой» (push на iOS работают только в установленной PWA, iOS 16.4+). Service worker регистрируется при загрузке приложения (`/sw.js`, отдаётся с `no-cache`) и только обслуживает push/клики, без кэширования.
- **Планировщик** внутри backend-процесса: запуск при старте + каждые `REMINDER_CHECK_INTERVAL_MINUTES` (по умолчанию 60). Догоняет пропущенное после рестарта.
- Для каждого активного пользователя с `reminders_enabled = 1`, у которого есть push-подписки или настроен email:
  - **«Выпить до»**: активные бутылки, у которых эффективная дата (`bottle.drink_until ?? vintage.drink_until`) ровно через 14 дней;
  - **Открытая бутылка**: статус `opened` и `opened_drink_by <= сегодня` (локальная дата пользователя по `timezone`).
- Один дайджест на пользователя: push уходит на все подписки пользователя, письмо — если настроен `SMTP_HOST` и заполнен `notify_email`. Записи в `reminder_deliveries` создаются, только если доставлен хотя бы один канал; повторные запуски не дублируют напоминания. При отсутствии SMTP push продолжает работать (`summary.skippedNoSmtp: true` относится только к письмам). Ручной запуск проверки для отладки: `POST /api/admin/reminders/run` (только через API, без кнопки в интерфейсе).

## 7. Frontend

### Маршруты (TanStack Router, file-based)

| Файл                          | URL                   | Назначение                                                                                                                                                                                                                           |
| ----------------------------- | --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `login.tsx`                   | `/login`              | Вход, выбор языка, закрытая регистрация.                                                                                                                                                                                             |
| `_app.tsx`                    | layout                | Проверка сессии, `AppShell` с навигацией.                                                                                                                                                                                            |
| `_app.index.tsx`              | `/`                   | Дашборд.                                                                                                                                                                                                                             |
| `_app.wines.index.tsx`        | `/wines`              | Поиск, фильтры, сортировки, сетка/список.                                                                                                                                                                                            |
| `_app.wines.new.tsx`          | `/wines/new`          | Мастер создания вина (+первый винтаж), принимает черновик AI и `?barcode=`.                                                                                                                                                          |
| `_app.wines.$wineId.tsx`      | `/wines/:id`          | Карточка вина, винтажи, фото, AI-сочетания, бутылки и действия.                                                                                                                                                                      |
| `_app.shelves.index.tsx`      | `/shelves`            | Список полок, создание/редактирование/удаление.                                                                                                                                                                                      |
| `_app.shelves.$shelfId.tsx`   | `/shelves/:id`        | Сетка полки (обычная/транспонированная), ячейки, бутылки без места; только размещение и перемещение бутылок (без создания/редактирования/жизненного цикла).                                                                          |
| `_app.wines.scan.tsx`         | `/wines/scan`         | Ручной ввод и сканирование камерой (ZXing), совпадения, добавление бутылки.                                                                                                                                                          |
| `_app.wines.import.tsx`       | `/wines/import`       | Распознавание вина по названию и/или фото: веб-поиск → проверяемый черновик → `/wines/new` или применение к существующему вину (создание/обновление винтажа и добавление бутылок); выбранные фото переносятся в форму/карточку вина. |
| `_app.map.tsx`                | `/map`                | SVG-карта мира (d3-geo + world-atlas): сводка, кликабельные маркеры и список стран с переключаемым выбором, карточка страны и переход к `/wines?country=…`; контраст для светлой и тёмной темы (`.wine-map`, `.wine-map-land`).      |
| `_app.history.tsx`            | `/history`            | Лента событий с фильтром по типу.                                                                                                                                                                                                    |
| `_app.dictionaries.index.tsx` | `/dictionaries`       | Справочники как в настройках телефона: список разделов.                                                                                                                                                                              |
| `_app.dictionaries.$kind.tsx` | `/dictionaries/:kind` | Раздел справочника с кнопкой «Назад» и CRUD (валидация `kind` в `beforeLoad`).                                                                                                                                                       |
| `_app.settings.index.tsx`     | `/settings`           | Редирект на `/settings/appearance`.                                                                                                                                                                                                  |
| `_app.settings.$tab.tsx`      | `/settings/:tab`      | Вкладки настроек (`appearance`, `notifications`, `ai`, `security`): интерфейс/тема/цвет (сохраняются сразу), push-уведомления (переключатель + тест), email/timezone, AI, пароль.                                                    |
| `_app.settings.users.tsx`     | `/settings/users`     | Управление пользователями (только админ).                                                                                                                                                                                            |

### Тема и i18n

- Тема применяется через `src/lib/theme.ts` (`applyAppearance`): `data-theme="light|dark"`, CSS-переменная `--accent`, `--radius` и `localStorage`-кэш `sw_appearance`; при режиме `auto` слушается `prefers-color-scheme`.
- Основной цвет — одна из 12 палитр (`MANTINE_PRIMARY_COLORS`), применяемых через CSS-переменную `--accent`, меняется в настройках и сразу обновляет `primaryColor` темы; выбор сохраняется на сервере и дублируется в `localStorage` (`sw_appearance`) для мгновенного применения при загрузке/логине.
- Стиль темы — `themePreset` (`classic`, `warm`, `cool`, `tinted`): набор скруглений и акцентов на CSS-переменных HeroUI/Tailwind. Основной цвет выбирается отдельно; хранится в профиле и кэше `sw_appearance`.
- Формы используют локальный controlled-хук `useForm` (`src/ui/form.ts`).
- Все элементы интерфейса — компоненты внутреннего UI-кита (`src/ui/core.tsx`, `src/ui/dates.tsx`) поверх HeroUI v3/Tailwind: `Button`/`ActionIcon`, `TextInput`/`Textarea`/`NumberField`, `Select`/`ComboBox` (`SelectSearchable`, `Autocomplete`), `TagsInput` (`TagGroup` + `ComboBox`), `DateInput` (`DatePicker` + `DateField` + `Calendar`), `Modal` (`Sheet` на мобильных, `Modal` на десктопе), `Table`, `Dropdown`, `Accordion`, `Tooltip`, `Progress`, `Alert`, `Chip`, `Switch`, `Card`, уведомления — HeroUI `Toast`; обёртки сохраняют прежний API страниц, а глобальный CSS сведён к фону/темам/сеткам. `Card` — единственная карточка-поверхность: вкладывать `Card` в `Card` нельзя (проверка `cards:check`), строки и плитки внутри карточек делаются обычными `div`/`button`.
- Загрузка и пустые состояния страниц/секций используют один компонент `StateView` (одинаковая геометрия, иконка/спиннер, заголовок, описание, действия); списки с фильтрами (вина, история) держат предыдущие данные через `placeholderData: keepPreviousData`, чтобы не прыгать при переключении.
- Переходы между страницами анимирует `PageTransition` (`src/components/PageTransition.tsx`): вложенный маршрут (`/wines` ↔ `/wines/:id`, `/dictionaries` ↔ `/dictionaries/:kind`) въезжает сбоку по направлению (вперёд — справа, назад — слева), переход между несвязанными разделами — лёгкий подъём снизу; при `prefers-reduced-motion` анимации отключаются.
- i18n: собственный контекст `I18nProvider` (`ru`/`en`); выбор языка сохраняется в профиле и `localStorage` (`sw_locale`), применяется мгновенно. Валюта — `Intl.NumberFormat` по выбранному коду, без конвертации.

### Иконки, favicon, тексты и переводы (правила из forever-wedding)

- **Иконки:** все иконки — lucide-react, но прямой импорт `lucide-react` разрешён только в `src/components/ui/icon/index.ts`. Остальные файлы импортируют иконки из этого реестра. Нарушение ловит `pnpm icons:check` (`scripts/check-icon-imports.mjs`).
- **Favicon и PWA-иконки:** исходник — `public/assets/icons/icon.svg` (логотип StassieWine). `pluginUpdateIcons` из `@jenesei-software/jenesei-plugin-vite` подключён в `workspaces/app-frontend/vite.config.ts` и на `buildStart` (`vite build` / `pnpm build`) генерирует PNG-набор 57…512 px (180×180 — с непрозрачным фоном `#FBF5E4`), `favicon.ico` (16/32/48) и `manifest.webmanifest` с `maskable` от 192 px. PNG-иконки и `favicon.ico` — **прозрачные**, фон для PWA задаётся только в `manifest.webmanifest` (`background_color`). Исключение — `icon-180x180.png` (`apple-touch-icon`): iOS при добавлении на домашний экран не поддерживает прозрачность и заливает её чёрным, поэтому 180×180 генерируется с непрозрачным фоном `#FBF5E4` и не включается в список иконок manifest. `index.html` ссылается на `/favicon.ico`, `/assets/icons/icon.svg`, `/assets/icons/icon-180x180.png` и `/manifest.webmanifest`. `pnpm icons:check` проверяет наличие всех ассетов и манифеста.
- **Тексты интерфейса:** только в `src/locales/en.json` и `src/locales/ru.json` (плоские ключи); `src/lib/messages.ts` — типизированный импорт этих JSON. Заголовки, подписи, ошибки и подсказки не пишутся inline-объектами `{ ru, en }` в компонентах; подписи типов/сладости/статусов в `format.ts` берутся из тех же JSON по ключам `wine.type.*`, `wine.sweetness.*`, `bottle.status.*`.
- **Паритет переводов:** `pnpm locales:check` (`scripts/check-locales.mjs`) — эталон `en.json`; в `ru.json` должен быть тот же набор ключей и непустые строковые значения. Новый текст добавляется сразу в оба файла.
- **Кэширование статики:** `index.html`, `manifest.webmanifest`, `sw.js`, `favicon.ico` и `/assets/icons/*` отдаются с `Cache-Control: no-cache`, хешированные `/assets/*` — `public, max-age=31536000, immutable`. Отсутствующий `/assets/*` возвращает `404` (не SPA `index.html`). Если старый таб после деплоя пытается загрузить удалённый чанк, модуль `src/lib/chunkReload.ts` ловит `vite:preloadError`/ошибку динамического импорта и один раз перезагружает страницу (с защитой от цикла), а fallback ошибки показывает понятное сообщение «Вышла новая версия сайта» с кнопкой обновления.
- **Переходы между страницами:** пункты меню заранее подгружают чанки маршрутов (`preload='render'`), а при ожидании любого lazy-маршрута сразу показывается `RoutePending` (loader), а не старый экран (`defaultPendingMs: 0`, `defaultPendingMinMs: 0`).

### Формы

- `WineForm` — пошаговый (`Stepper`) мастер: основное → происхождение → винтаж (только создание) → заметки. Справочники подставляются в `Autocomplete`/`TagsInput`; новые значения создаются на сервере при сохранении.
- `VintageModal`, `AddBottleModal` (одна/несколько бутылок), `MoveBottleModal`, `OpenBottleModal`, `ShelfFormModal`.
- Все селекты в приложении (формы, модалки, фильтры, настройки, вход) идут через `AdaptiveSelect` и кастомный `Select` UI-кита на всех устройствах; выпадающий список рендерится через портал и не обрезается модалками/bottom sheet.
- Мобильная навигация: снизу плавающая панель из 4 пунктов (`Главная`, `Вина`, `Полки`, `Ещё`), шит «Ещё» содержит `Карту`, `Историю`, `Справочники`, `Настройки`, `Пользователи`, переключатель темы и выход; глобальный header не используется ни на мобилке, ни на десктопе: заголовки и «Назад» живут в `PageHeader`, а на десктопе слева полноэкранный sidebar с брендом сверху и переключателем темы/профилем/выходом внизу. Подразделы страниц переключаются табами `PageTabs` (настройки, наличие в списке вин).
- Кнопки «Сохранить» в формах редактирования (настройки уведомлений и AI, вино, винтаж, бутылка, перемещение, полка, справочник) неактивны, пока значения не отличаются от исходных; в формах создания они дополнительно требуют обязательные поля.
- Подтверждения — локальный `@ui/modals` (`modals.openConfirmModal`), уведомления — локальный `@ui/notifications`.

## 8. Ограничения и осознанные компромиссы

- **Один реплика** backend: SQLite и локальные файлы не предназначены для горизонтального масштабирования. Для личного/малого многопользовательского приложения этого достаточно; при росте — PostgreSQL + S3.
- **Валюта** не конвертируется: меняется только символ/формат.
- **Языки:** русский и английский; свободные текстовые поля (названия, заметки) не переводятся.
- **Регистрация** только администратором; восстановление пароля — сброс администратором (email-восстановление не реализовано).
- **Напоминания:** push требуют HTTPS (есть в production) и исходящего доступа к push-сервисам браузеров; на iPhone — только установленная PWA (iOS 16.4+). Email-напоминания опциональны и требуют SMTP. AI — ключ пользователя (или глобальный fallback).
- **Карта** использует локальный `world-atlas/countries-110m.json` и собственный список координат стран; страны вне списка отображаются в статистике, но без маркера.
- **Штрихкод** сканируется в браузере (ZXing); на устройствах без камеры остаётся ручной ввод.

## 9. Проверка

- `workspaces/app-backend/tests/domain.test.ts` — 31 тест: наличие/статусы бутылок, цены и агрегаты, уникальность ячейки и перемещение, массовое добавление, эффективная дата «выпить до» на полке, дата допития бутылки, изменение срока «выпить до» у открытой бутылки, полки и удаление последней полки, мягкое удаление и история, штрихкоды, уникальность года, фильтры, справочники, изоляция пользователей, настройки темы, напоминания (email и push, очистка протухших подписок, HTTP-подписки), AI-конфигурация/шифрование, mock AI-вызовы, отсутствие регистрации, HTTP-поток полки.
- `corepack pnpm check` — Biome, TypeScript во всех пакетах, Vitest.
- `corepack pnpm build` — tsup backend + Vite frontend (генерирует `routeTree.gen.ts`).
