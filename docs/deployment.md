# Деплой StassieWine

Личные параметры площадки (реальный домен, IP сервера, имена/UUID ресурсов Coolify, email администратора) в этот файл не записываются. Храните их в локальном `docs/deployment.local.md` (игнорируется git) или в password manager.

## Общие параметры

| Параметр          | Пример / значение                                                        |
| ----------------- | ------------------------------------------------------------------------ |
| Публичный домен   | `https://your-domain.example`                                            |
| Сервер            | Coolify на вашем сервере                                                 |
| Репозиторий       | ваш GitHub-репозиторий, ветка `main`                                     |
| Сборка            | `Dockerfile` из корня репозитория (multi-stage, один контейнер)          |
| Порт приложения   | `3000`                                                                   |
| Healthcheck       | `GET /api/health`                                                        |
| Постоянный volume | `/data` (SQLite + загруженные фото)                                      |
| Автодеплой        | Coolify webhook / auto-deploy при push в `main`                          |
| TLS               | терминирует Coolify/Traefik (Let's Encrypt), контейнер слушает HTTP:3000 |

## 1. DNS

Создайте DNS-запись для своего домена на IP сервера:

```text
your-domain.example    A    <IP вашего сервера>
```

После распространения DNS проверьте:

```powershell
Resolve-DnsName your-domain.example
```

## 2. Приложение в Coolify

Создать новое приложение (Application) в Coolify:

- **Source:** ваш GitHub-репозиторий, ветка `main`.
- **Build Pack:** Dockerfile.
- **Base Directory:** `/` (корень репозитория).
- **Dockerfile Location:** `/Dockerfile`.
- **Ports Exposes:** `3000`.
- **Domains:** `https://your-domain.example`.
- **Healthcheck Path:** `/api/health`.
- **Persistent Storage:** volume `stassiewine-data`, mount path `/data`.
- **Auto Deploy:** включить (push в `main` → пересборка и деплой).
- **Watch Paths:** не ограничивать (или `workspaces/**`, `Dockerfile`, `package.json`, `pnpm-lock.yaml`).

Один реплика (`Replicas = 1`): SQLite и файлы на локальном volume не расшариваются между репликами.

## 3. Переменные окружения Coolify

Обязательные для production:

```dotenv
NODE_ENV=production
PORT=3000
APP_ORIGIN=https://your-domain.example
DATA_DIR=/data
FRONTEND_DIST=/app/frontend

# Сгенерировать: openssl rand -hex 32
SESSION_SECRET=<случайная строка 32+ байта>
APP_ENCRYPTION_KEY=<случайная строка 32+ байта>

# Первый администратор (создаётся только при пустой таблице users)
ADMIN_EMAIL=<ваш email>
ADMIN_PASSWORD=<сильный пароль>
ADMIN_LOCALE=ru
ADMIN_CURRENCY=RUB
```

Необязательные:

```dotenv
# Почта для напоминаний. Без SMTP_HOST письма не отправляются, остальное работает.
SMTP_HOST=
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=
SMTP_PASSWORD=
MAIL_FROM=StassieWine <no-reply@your-domain.example>

# Частота проверки напоминаний, минут
REMINDER_CHECK_INTERVAL_MINUTES=60

# VAPID-ключи для push-уведомлений (необязательно: если пусто, ключи
# генерируются один раз и сохраняются в БД на volume /data)
# VAPID_PUBLIC_KEY=
# VAPID_PRIVATE_KEY=
# VAPID_SUBJECT=mailto:admin@example.com

# Глобальный fallback AI (обычно AI настраивается каждым пользователем в Настройках)
AI_BASE_URL=
AI_MODEL=
AI_API_KEY=
```

Примечания:

- `APP_ENCRYPTION_KEY` шифрует AI-ключи пользователей в БД. Если не задан, используется sha256 от `SESSION_SECRET`; лучше задать отдельно и не менять после появления AI-ключей.
- `SESSION_SECRET` меняет только подписи/шифрование; при смене `APP_ENCRYPTION_KEY` сохранённые AI-ключи придётся ввести заново.
- `ADMIN_PASSWORD` из env не перезаписывает существующего администратора при последующих деплоях.
- Секреты хранить только в Coolify (или password manager), не в git.
- **Push-уведомления:** работают в production на HTTPS без дополнительных ключей — VAPID-ключи сгенерируются при первом обращении и сохранятся в SQLite на `/data`. Если ключи заданы в env, они имеют приоритет (удобно при переносе/нескольких окружениях). На iPhone push работают только после добавления сайта на экран «Домой» (iOS 16.4+). На сервере нужен исходящий HTTPS к push-сервисам браузеров (FCM/Mozilla/Apple).

## 4. Сборка образа

`Dockerfile`:

1. **builder**: `node:24.22.2-bookworm-slim` + pnpm 10.34.9, `pnpm install --frozen-lockfile`, `pnpm build` (tsup backend + Vite frontend).
2. **runtime**: тот же Node, `pnpm install --frozen-lockfile --prod --filter @stassiewine/backend...`, копируются `workspaces/app-backend/dist`, `workspaces/app-frontend/dist` → `/app/frontend`.
3. Запуск: `node workspaces/app-backend/dist/main.js` от пользователя `node`, volume `/data`, `EXPOSE 3000`.

Локальная проверка (если установлен Docker):

```powershell
docker build -t stassiewine:local .
docker run --rm -p 4310:3000 -e APP_ORIGIN=http://127.0.0.1:4310 -e SESSION_SECRET=local_secret_32_chars_minimum_value -e ADMIN_EMAIL=admin@local.test -e ADMIN_PASSWORD=change_me_now -v stassiewine-local-data:/data stassiewine:local
```

Открыть `http://127.0.0.1:4310`.

## 5. Первый деплой и проверка

1. Залить код в `main` GitHub-репозитория.
2. Создать DNS-запись и приложение в Coolify (см. выше), заполнить env, подключить volume `/data`.
3. Нажать Deploy (или дождаться автодеплоя после push).
4. Проверить:

```powershell
Invoke-WebRequest -UseBasicParsing https://your-domain.example/api/health
Invoke-WebRequest -UseBasicParsing https://your-domain.example/ | Select-Object StatusCode
```

5. Войти администратором из `ADMIN_EMAIL` / `ADMIN_PASSWORD`.
6. Создать пользователей в разделе **Пользователи**.
7. В **Настройки → Уведомления** включить **Push-уведомления** (браузер запросит разрешение) и проверить кнопкой **Отправить тестовое уведомление**. На iPhone сначала добавить сайт на экран «Домой». При необходимости настроить SMTP для email-fallback и часовой пояс для расписания.
8. Каждому пользователю — при необходимости AI-провайдер, модель и ключ в **Настройки → AI-помощник**.

## 6. Миграции

SQL-миграции лежат в `workspaces/app-backend/src/db/index.ts` и применяются автоматически при старте процесса (таблица `_migrations`). Перед деплоем новой версии делайте backup (см. ниже). Откат кода на предыдущий образ безопасен, пока схема обратно совместима; для несовместимых изменений схемы предусматривайте отдельный план миграции.

## 7. Backup и restore

Все данные — в volume `/data`:

- `/data/stassiewine.db` (SQLite, WAL: рядом `-wal`, `-shm`);
- `/data/uploads/photos/<userId>/...` (WebP-фото).

### Backup

Копировать файл SQLite «на живую» вместе с WAL ненадёжно. Используйте `VACUUM INTO` через контейнер:

```bash
# На сервере, в каталоге compose/контейнера приложения
docker exec <container> node -e "const Database=require('better-sqlite3'); const db=new Database('/data/stassiewine.db'); db.exec(\"VACUUM INTO '/data/backup-stassiewine.db'\");"
docker cp <container>:/data/backup-stassiewine.db ./stassiewine-$(date +%F).db
docker cp <container>:/data/uploads ./stassiewine-uploads-$(date +%F)
```

Затем удалить временный `/data/backup-stassiewine.db` из контейнера и хранить копии вне сервера. Настроить ежедневный запуск (cron на сервере или Coolify Scheduled Task) и периодически проверять restore.

### Restore

1. Остановить приложение в Coolify.
2. Заменить `/data/stassiewine.db` (и удалить `-wal`/`-shm`) и каталог `/data/uploads` из свежего backup.
3. Запустить приложение, проверить `/api/health`, вход и наличие вин/фото.

## 8. Эксплуатация

- **Логи:** Coolify → приложение → Logs (Fastify structured logs; ошибки старта и напоминаний видны там же).
- **Рестарт:** Coolify → Restart; данные сохраняются на volume.
- **Обновление:** push в `main` → авто-деплой; либо ручной Deploy в Coolify.
- **Откат:** в Coolify задеплоить предыдущий образ/коммит (если образы сохраняются) либо `git revert` и push.
- **Часовой пояс напоминаний:** у каждого пользователя свой `timezone` в настройках; планировщик проверяет push-подписки и (если настроен SMTP) почту каждый час.
- **Мониторинг диска:** volume `/data` растёт за счёт фото (WebP ~100–300 КБ на фото); следить за свободным местом.
- **Безопасность:** не публиковать порт 3000 напрямую в интернет без Coolify/TLS; не отключать проверку Origin; хранить `.env`/секреты только в Coolify и password manager.
