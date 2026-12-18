import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';

export type Db = Database.Database;

const MIGRATIONS: Array<{ id: string; sql: string; run?: (db: Db) => void }> = [
  {
    id: '001_init',
    sql: `
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  login_email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('admin','user')),
  is_active INTEGER NOT NULL DEFAULT 1,
  locale TEXT NOT NULL DEFAULT 'ru',
  currency TEXT NOT NULL DEFAULT 'RUB',
  grid_columns INTEGER,
  compact_list INTEGER NOT NULL DEFAULT 0,
  theme TEXT NOT NULL DEFAULT 'auto',
  primary_color TEXT NOT NULL DEFAULT 'grape',
  reminders_enabled INTEGER NOT NULL DEFAULT 1,
  notify_email TEXT,
  timezone TEXT NOT NULL DEFAULT 'UTC',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_user_idx ON sessions(user_id);

CREATE TABLE IF NOT EXISTS user_ai_settings (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  base_url TEXT NOT NULL,
  model TEXT NOT NULL,
  api_key_enc TEXT,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS dictionaries (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  name TEXT NOT NULL,
  name_norm TEXT NOT NULL,
  country_code TEXT,
  region TEXT,
  website TEXT,
  volume_ml INTEGER,
  parent_id TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (user_id, kind, name_norm)
);
CREATE INDEX IF NOT EXISTS dictionaries_kind_idx ON dictionaries(user_id, kind);

CREATE TABLE IF NOT EXISTS wines (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  type TEXT NOT NULL,
  sweetness TEXT NOT NULL,
  volume_ml INTEGER,
  country_code TEXT,
  region_id TEXT REFERENCES dictionaries(id) ON DELETE SET NULL,
  appellation_id TEXT REFERENCES dictionaries(id) ON DELETE SET NULL,
  source_note TEXT,
  note TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT
);
CREATE INDEX IF NOT EXISTS wines_user_idx ON wines(user_id, deleted_at);

CREATE TABLE IF NOT EXISTS wine_dictionary_links (
  wine_id TEXT NOT NULL REFERENCES wines(id) ON DELETE CASCADE,
  dictionary_id TEXT NOT NULL REFERENCES dictionaries(id) ON DELETE CASCADE,
  PRIMARY KEY (wine_id, dictionary_id)
);
CREATE INDEX IF NOT EXISTS wine_links_dict_idx ON wine_dictionary_links(dictionary_id);

CREATE TABLE IF NOT EXISTS wine_photos (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  wine_id TEXT REFERENCES wines(id) ON DELETE CASCADE,
  vintage_id TEXT REFERENCES vintages(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  file_name TEXT NOT NULL,
  thumb_name TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS wine_photos_wine_idx ON wine_photos(wine_id);
CREATE INDEX IF NOT EXISTS wine_photos_vintage_idx ON wine_photos(vintage_id);

CREATE TABLE IF NOT EXISTS vintages (
  id TEXT PRIMARY KEY,
  wine_id TEXT NOT NULL REFERENCES wines(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  year INTEGER NOT NULL,
  abv REAL,
  barcode TEXT,
  price REAL,
  drink_until TEXT,
  rating REAL,
  comment TEXT,
  tasting_notes TEXT,
  ai_tasting_notes TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT
);
CREATE INDEX IF NOT EXISTS vintages_wine_idx ON vintages(wine_id, deleted_at);
CREATE INDEX IF NOT EXISTS vintages_barcode_idx ON vintages(barcode);
CREATE UNIQUE INDEX IF NOT EXISTS vintages_wine_year_uq ON vintages(wine_id, year) WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS wine_food_suggestions (
  id TEXT PRIMARY KEY,
  wine_id TEXT NOT NULL REFERENCES wines(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS shelves (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  location TEXT,
  rows INTEGER NOT NULL DEFAULT 0,
  cols INTEGER NOT NULL DEFAULT 0,
  row_labels TEXT NOT NULL DEFAULT '[]',
  col_labels TEXT NOT NULL DEFAULT '[]',
  transpose INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS bottles (
  id TEXT PRIMARY KEY,
  vintage_id TEXT NOT NULL REFERENCES vintages(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  shelf_id TEXT REFERENCES shelves(id) ON DELETE SET NULL,
  row_index INTEGER,
  col_index INTEGER,
  purchase_price REAL,
  drink_until TEXT,
  status TEXT NOT NULL DEFAULT 'closed' CHECK (status IN ('closed','opened','consumed','deleted')),
  opened_at TEXT,
  open_reason TEXT,
  opened_drink_by TEXT,
  consumed_at TEXT,
  deleted_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS bottles_vintage_idx ON bottles(vintage_id);
CREATE INDEX IF NOT EXISTS bottles_user_status_idx ON bottles(user_id, status);
CREATE INDEX IF NOT EXISTS bottles_shelf_idx ON bottles(shelf_id);
CREATE UNIQUE INDEX IF NOT EXISTS bottle_active_cell_uq
  ON bottles(shelf_id, row_index, col_index)
  WHERE shelf_id IS NOT NULL AND row_index IS NOT NULL AND col_index IS NOT NULL
    AND status IN ('closed','opened');

CREATE TABLE IF NOT EXISTS history_events (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  wine_id TEXT,
  vintage_id TEXT,
  bottle_id TEXT,
  shelf_id TEXT,
  wine_name TEXT NOT NULL,
  vintage_year INTEGER,
  shelf_name TEXT,
  cell_label TEXT,
  note TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS history_user_created_idx ON history_events(user_id, created_at);
CREATE INDEX IF NOT EXISTS history_shelf_idx ON history_events(user_id, shelf_id);

CREATE TABLE IF NOT EXISTS reminder_deliveries (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  due_date TEXT NOT NULL,
  sent_at TEXT NOT NULL,
  UNIQUE (kind, entity_id, due_date)
);
`,
  },
  {
    id: '002_bottle_purchase_source',
    sql: `
ALTER TABLE bottles ADD COLUMN source TEXT;
ALTER TABLE bottles ADD COLUMN source_note TEXT;
`,
  },
  {
    id: '003_bottle_sources_dictionary',
    sql: `
CREATE TABLE IF NOT EXISTS bottle_dictionary_links (
  bottle_id TEXT NOT NULL REFERENCES bottles(id) ON DELETE CASCADE,
  dictionary_id TEXT NOT NULL REFERENCES dictionaries(id) ON DELETE CASCADE,
  PRIMARY KEY (bottle_id, dictionary_id)
);
CREATE INDEX IF NOT EXISTS bottle_links_dict_idx ON bottle_dictionary_links(dictionary_id);
INSERT OR IGNORE INTO dictionaries (id, user_id, kind, name, name_norm, created_at, updated_at)
SELECT lower(hex(randomblob(16))), b.user_id, 'source', trim(b.source), lower(trim(b.source)), datetime('now'), datetime('now')
FROM bottles b
WHERE b.source IS NOT NULL AND trim(b.source) != ''
  AND NOT EXISTS (
    SELECT 1 FROM dictionaries d
    WHERE d.user_id = b.user_id AND d.kind = 'source' AND d.name_norm = lower(trim(b.source))
  );
INSERT OR IGNORE INTO bottle_dictionary_links (bottle_id, dictionary_id)
SELECT b.id, d.id
FROM bottles b
JOIN dictionaries d ON d.user_id = b.user_id AND d.kind = 'source' AND d.name_norm = lower(trim(b.source))
WHERE b.source IS NOT NULL AND trim(b.source) != '';
`,
  },
  {
    id: '004_remove_volume_dictionary',
    sql: `
DELETE FROM dictionaries WHERE kind = 'volume';
`,
  },
  {
    id: '005_dedupe_dictionary_norms',
    sql: '',
    run(db) {
      // SQLite lower() не понижает регистр кириллицы, поэтому миграция 003 могла
      // создать дубликат справочника источника. Нормализуем name_norm в JS и склеиваем дубли.
      const normalize = (value: string) => value.trim().toLowerCase().replace(/\s+/g, ' ');
      const rows = db
        .prepare('SELECT id, user_id, kind, name, name_norm FROM dictionaries ORDER BY rowid')
        .all() as Array<{ id: string; user_id: string; kind: string; name: string; name_norm: string }>;
      const groups = new Map<string, typeof rows>();
      for (const row of rows) {
        const key = `${row.user_id}\u0000${row.kind}\u0000${normalize(row.name)}`;
        const list = groups.get(key) ?? [];
        list.push(row);
        groups.set(key, list);
      }
      for (const group of groups.values()) {
        const keep = group.find((row) => row.name_norm === normalize(row.name)) ?? group[0];
        const norm = normalize(keep.name);
        if (keep.name_norm !== norm) {
          db.prepare('UPDATE dictionaries SET name_norm = ? WHERE id = ?').run(norm, keep.id);
        }
        for (const duplicate of group) {
          if (duplicate.id === keep.id) continue;
          db.prepare(
            `INSERT OR IGNORE INTO wine_dictionary_links (wine_id, dictionary_id)
             SELECT wine_id, ? FROM wine_dictionary_links WHERE dictionary_id = ?`,
          ).run(keep.id, duplicate.id);
          db.prepare('DELETE FROM wine_dictionary_links WHERE dictionary_id = ?').run(duplicate.id);
          db.prepare(
            `INSERT OR IGNORE INTO bottle_dictionary_links (bottle_id, dictionary_id)
             SELECT bottle_id, ? FROM bottle_dictionary_links WHERE dictionary_id = ?`,
          ).run(keep.id, duplicate.id);
          db.prepare('DELETE FROM bottle_dictionary_links WHERE dictionary_id = ?').run(duplicate.id);
          db.prepare('DELETE FROM dictionaries WHERE id = ?').run(duplicate.id);
        }
      }
    },
  },
  {
    id: '006_push_notifications',
    sql: `
CREATE TABLE IF NOT EXISTS push_subscriptions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  endpoint TEXT NOT NULL UNIQUE,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  user_agent TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  last_success_at TEXT,
  last_failure_at TEXT
);
CREATE INDEX IF NOT EXISTS push_subscriptions_user_idx ON push_subscriptions(user_id);

CREATE TABLE IF NOT EXISTS app_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
`,
  },
  {
    id: '007_theme_preset',
    sql: `
ALTER TABLE users ADD COLUMN theme_preset TEXT NOT NULL DEFAULT 'classic';
`,
  },
  {
    id: '008_unify_deadline_wording',
    sql: `
UPDATE history_events SET note = replace(note, 'Допить до ', 'Выпить до ') WHERE note LIKE 'Допить до %';
UPDATE history_events SET note = replace(note, '(допить до ', '(выпить до ') WHERE note LIKE '%(допить до %';
`,
  },
];

export function openDatabase(databasePath: string): Db {
  if (databasePath !== ':memory:') {
    fs.mkdirSync(path.dirname(databasePath), { recursive: true });
  }
  const db = new Database(databasePath);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.pragma('busy_timeout = 5000');
  db.function('contains_ci', { deterministic: true }, (haystack: unknown, needle: unknown) => {
    if (typeof haystack !== 'string' || typeof needle !== 'string') return 0;
    return haystack.toLocaleLowerCase('ru').includes(needle.toLocaleLowerCase('ru')) ? 1 : 0;
  });
  migrate(db);
  return db;
}

export function migrate(db: Db): void {
  db.exec('CREATE TABLE IF NOT EXISTS _migrations (id TEXT PRIMARY KEY, applied_at TEXT NOT NULL)');
  const applied = new Set(
    (db.prepare('SELECT id FROM _migrations').all() as Array<{ id: string }>).map((row) => row.id),
  );
  const insert = db.prepare('INSERT INTO _migrations (id, applied_at) VALUES (?, ?)');
  for (const migration of MIGRATIONS) {
    if (applied.has(migration.id)) continue;
    db.transaction(() => {
      if (migration.sql) db.exec(migration.sql);
      migration.run?.(db);
      insert.run(migration.id, new Date().toISOString());
    })();
  }
}

export function nowIso(): string {
  return new Date().toISOString();
}

export function newId(): string {
  return crypto.randomUUID();
}
