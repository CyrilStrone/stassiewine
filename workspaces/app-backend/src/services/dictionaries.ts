import {
  DEFAULT_VOLUME_DICTIONARY,
  type DictionaryInput,
  type DictionaryKind,
  normalizedName,
} from '@stassiewine/contracts';
import { type Db, newId, nowIso } from '../db';
import { AppError, conflict, notFound } from '../errors';
import { toNumber } from './common';
import { seedVolumeDictionary } from './users';

export interface DictionaryRow {
  id: string;
  user_id: string;
  kind: DictionaryKind;
  name: string;
  name_norm: string;
  country_code: string | null;
  region: string | null;
  website: string | null;
  volume_ml: number | null;
  parent_id: string | null;
  created_at: string;
  updated_at: string;
}

export function publicDictionary(row: DictionaryRow) {
  return {
    id: row.id,
    kind: row.kind,
    name: row.name,
    countryCode: row.country_code,
    region: row.region,
    website: row.website,
    volumeMl: row.volume_ml,
    parentId: row.parent_id,
    createdAt: row.created_at,
  };
}

export function listDictionaries(db: Db, userId: string) {
  const rows = db
    .prepare(
      `SELECT d.*, (SELECT COUNT(*) FROM wine_dictionary_links l WHERE l.dictionary_id = d.id) AS wine_count
       FROM dictionaries d WHERE d.user_id = ? ORDER BY d.kind, d.name COLLATE NOCASE`,
    )
    .all(userId) as Array<DictionaryRow & { wine_count: number }>;
  return rows.map((row) => ({ ...publicDictionary(row), wineCount: row.wine_count }));
}

export function ensureDictionary(
  db: Db,
  userId: string,
  kind: DictionaryKind,
  name: string,
  extra: Partial<DictionaryInput> = {},
): DictionaryRow {
  const cleanName = name.trim();
  if (!cleanName) throw new Error('Dictionary name is empty');
  const norm = normalizedName(cleanName);
  const existing = db
    .prepare('SELECT * FROM dictionaries WHERE user_id = ? AND kind = ? AND name_norm = ?')
    .get(userId, kind, norm) as DictionaryRow | undefined;
  if (existing) return existing;
  const id = newId();
  const now = nowIso();
  let volumeMl = extra.volumeMl ?? null;
  if (kind === 'volume' && volumeMl == null) {
    const match = cleanName.match(/\d+/);
    volumeMl = match ? Number(match[0]) : null;
  }
  db.prepare(
    `INSERT INTO dictionaries (id, user_id, kind, name, name_norm, country_code, region, website, volume_ml, parent_id, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    userId,
    kind,
    cleanName,
    norm,
    extra.countryCode ?? null,
    extra.region ?? null,
    extra.website ?? null,
    volumeMl,
    extra.parentId ?? null,
    now,
    now,
  );
  return db.prepare('SELECT * FROM dictionaries WHERE id = ?').get(id) as DictionaryRow;
}

export function createDictionary(db: Db, userId: string, input: DictionaryInput) {
  const norm = normalizedName(input.name);
  const existing = db
    .prepare('SELECT id FROM dictionaries WHERE user_id = ? AND kind = ? AND name_norm = ?')
    .get(userId, input.kind, norm);
  if (existing) throw conflict('DICTIONARY_DUPLICATE', 'This item already exists');
  const row = ensureDictionary(db, userId, input.kind, input.name, input);
  return publicDictionary(row);
}

export function updateDictionary(db: Db, userId: string, id: string, input: DictionaryInput) {
  const row = db.prepare('SELECT * FROM dictionaries WHERE id = ? AND user_id = ?').get(id, userId) as
    | DictionaryRow
    | undefined;
  if (!row) throw notFound('Dictionary item not found');
  const norm = normalizedName(input.name);
  const duplicate = db
    .prepare('SELECT id FROM dictionaries WHERE user_id = ? AND kind = ? AND name_norm = ? AND id != ?')
    .get(userId, input.kind, norm, id);
  if (duplicate) throw conflict('DICTIONARY_DUPLICATE', 'This item already exists');
  db.prepare(
    `UPDATE dictionaries SET kind = ?, name = ?, name_norm = ?, country_code = ?, region = ?, website = ?, volume_ml = ?, parent_id = ?, updated_at = ?
     WHERE id = ? AND user_id = ?`,
  ).run(
    input.kind,
    input.name.trim(),
    norm,
    input.countryCode,
    input.region,
    input.website,
    input.volumeMl ?? (input.kind === 'volume' ? toNumber(input.name.match(/\d+/)?.[0]) : null),
    input.parentId,
    nowIso(),
    id,
    userId,
  );
  return publicDictionary(db.prepare('SELECT * FROM dictionaries WHERE id = ?').get(id) as DictionaryRow);
}

export function deleteDictionary(db: Db, userId: string, id: string): void {
  const row = db.prepare('SELECT id FROM dictionaries WHERE id = ? AND user_id = ?').get(id, userId);
  if (!row) throw notFound('Dictionary item not found');
  db.prepare('DELETE FROM dictionaries WHERE id = ? AND user_id = ?').run(id, userId);
}

export function resetDefaultDictionaries(db: Db, userId: string): void {
  seedVolumeDictionary(db, userId);
  const existing = db
    .prepare("SELECT COUNT(*) AS count FROM dictionaries WHERE user_id = ? AND kind = 'volume'")
    .get(userId) as { count: number };
  if (existing.count === 0) {
    for (const item of DEFAULT_VOLUME_DICTIONARY) {
      try {
        ensureDictionary(db, userId, 'volume', item.name, { volumeMl: item.volumeMl });
      } catch (error) {
        if (!(error instanceof AppError)) throw error;
      }
    }
  }
}
