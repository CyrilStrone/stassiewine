import type { PhotoKind, VintageInput, WineInput } from '@stassiewine/contracts';
import { type Db, newId, nowIso } from '../db';
import { conflict, notFound } from '../errors';
import { asBool, parseJsonArray, splitSqlList } from './common';
import { ensureDictionary } from './dictionaries';
import { recordEvent } from './history';
import { photoUrl } from './photos';

export function vintageAvgPriceSql(v: string): string {
  return `(
    (COALESCE(${v}.price, 0) + COALESCE((
      SELECT SUM(COALESCE(b.purchase_price, ${v}.price)) FROM bottles b
      WHERE b.vintage_id = ${v}.id AND b.status != 'deleted' AND COALESCE(b.purchase_price, ${v}.price) IS NOT NULL
    ), 0))
    / NULLIF(
      (CASE WHEN ${v}.price IS NOT NULL THEN 1 ELSE 0 END) +
      (SELECT COUNT(*) FROM bottles b WHERE b.vintage_id = ${v}.id AND b.status != 'deleted' AND COALESCE(b.purchase_price, ${v}.price) IS NOT NULL),
      0
    )
  )`;
}

const WINE_SELECT = `
SELECT w.id, w.name, w.type, w.sweetness, w.volume_ml, w.country_code, w.region_id, w.appellation_id,
  w.source_note, w.note, w.created_at, w.updated_at,
  r.name AS region_name, a.name AS appellation_name,
  (SELECT COUNT(*) FROM vintages v WHERE v.wine_id = w.id AND v.deleted_at IS NULL) AS vintage_count,
  (SELECT COUNT(*) FROM bottles b JOIN vintages v ON v.id = b.vintage_id
    WHERE v.wine_id = w.id AND v.deleted_at IS NULL AND b.status IN ('closed','opened')) AS in_stock,
  (SELECT COUNT(*) FROM bottles b JOIN vintages v ON v.id = b.vintage_id
    WHERE v.wine_id = w.id AND v.deleted_at IS NULL AND b.status = 'closed') AS sealed_count,
  (SELECT COUNT(*) FROM bottles b JOIN vintages v ON v.id = b.vintage_id
    WHERE v.wine_id = w.id AND v.deleted_at IS NULL AND b.status = 'opened') AS opened_count,
  (SELECT AVG(v.rating) FROM vintages v WHERE v.wine_id = w.id AND v.deleted_at IS NULL AND v.rating IS NOT NULL) AS avg_rating,
  (SELECT MIN(v.year) FROM vintages v WHERE v.wine_id = w.id AND v.deleted_at IS NULL) AS min_year,
  (SELECT MAX(v.year) FROM vintages v WHERE v.wine_id = w.id AND v.deleted_at IS NULL) AS max_year,
  (SELECT MIN(COALESCE(b.drink_until, v.drink_until)) FROM bottles b JOIN vintages v ON v.id = b.vintage_id
    WHERE v.wine_id = w.id AND v.deleted_at IS NULL AND b.status IN ('closed','opened')
      AND COALESCE(b.drink_until, v.drink_until) IS NOT NULL) AS nearest_drink_until,
  (SELECT AVG(${vintageAvgPriceSql('vv')}) FROM vintages vv WHERE vv.wine_id = w.id AND vv.deleted_at IS NULL) AS avg_price,
  (SELECT p.id FROM wine_photos p WHERE p.wine_id = w.id AND p.vintage_id IS NULL
    ORDER BY CASE p.kind WHEN 'face' THEN 0 WHEN 'front_label' THEN 1 ELSE 2 END, p.created_at LIMIT 1) AS primary_photo_id
FROM wines w
LEFT JOIN dictionaries r ON r.id = w.region_id
LEFT JOIN dictionaries a ON a.id = w.appellation_id
WHERE w.user_id = ? AND w.deleted_at IS NULL
`;

interface WineSqlRow {
  id: string;
  name: string;
  type: string;
  sweetness: string;
  volume_ml: number | null;
  country_code: string | null;
  region_id: string | null;
  appellation_id: string | null;
  source_note: string | null;
  note: string | null;
  created_at: string;
  updated_at: string;
  region_name: string | null;
  appellation_name: string | null;
  vintage_count: number;
  in_stock: number;
  sealed_count: number;
  opened_count: number;
  avg_rating: number | null;
  min_year: number | null;
  max_year: number | null;
  nearest_drink_until: string | null;
  avg_price: number | null;
  primary_photo_id: string | null;
}

function mapWine(row: WineSqlRow) {
  return {
    id: row.id,
    name: row.name,
    type: row.type,
    sweetness: row.sweetness,
    volumeMl: row.volume_ml,
    countryCode: row.country_code,
    regionId: row.region_id,
    regionName: row.region_name,
    appellationId: row.appellation_id,
    appellationName: row.appellation_name,
    sourceNote: row.source_note,
    note: row.note,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    vintageCount: row.vintage_count,
    inStock: row.in_stock,
    sealedCount: row.sealed_count,
    openedCount: row.opened_count,
    avgRating: row.avg_rating == null ? null : Number(row.avg_rating),
    minYear: row.min_year,
    maxYear: row.max_year,
    nearestDrinkUntil: row.nearest_drink_until,
    avgPrice: row.avg_price == null ? null : Number(row.avg_price),
    primaryPhotoUrl: row.primary_photo_id ? photoUrl(row.primary_photo_id) : null,
  };
}

export interface WineListFilters {
  search?: string;
  availability?: string;
  type?: string;
  country?: string;
  grape?: string;
  food?: string;
  attribute?: string;
  abvMin?: number;
  abvMax?: number;
  ratingMin?: number;
  priceMin?: number;
  priceMax?: number;
  year?: number;
  sort?: string;
}

export function listWines(db: Db, userId: string, filters: WineListFilters = {}) {
  const where: string[] = ['1 = 1'];
  const params: unknown[] = [userId];
  if (filters.search?.trim()) {
    where.push('contains_ci(q.name, ?) = 1');
    params.push(filters.search.trim());
  }
  if (filters.availability === 'in_stock') where.push('q.in_stock > 0');
  if (filters.availability === 'out_of_stock') where.push('q.in_stock = 0');
  if (filters.type) {
    where.push('q.type = ?');
    params.push(filters.type);
  }
  if (filters.country) {
    where.push('q.country_code = ?');
    params.push(filters.country.toUpperCase());
  }
  const dictFilter = (kind: string, value: string | undefined) => {
    if (!value?.trim()) return;
    where.push(
      `EXISTS (SELECT 1 FROM wine_dictionary_links l JOIN dictionaries d ON d.id = l.dictionary_id
       WHERE l.wine_id = q.id AND d.kind = ? AND d.name_norm = ?)`,
    );
    params.push(kind, value.trim().toLowerCase().replace(/\s+/g, ' '));
  };
  dictFilter('grape', filters.grape);
  dictFilter('food', filters.food);
  dictFilter('attribute', filters.attribute);
  if (filters.abvMin != null) {
    where.push(
      `EXISTS (SELECT 1 FROM vintages v WHERE v.wine_id = q.id AND v.deleted_at IS NULL AND v.abv IS NOT NULL AND v.abv >= ?)`,
    );
    params.push(filters.abvMin);
  }
  if (filters.abvMax != null) {
    where.push(
      `EXISTS (SELECT 1 FROM vintages v WHERE v.wine_id = q.id AND v.deleted_at IS NULL AND v.abv IS NOT NULL AND v.abv <= ?)`,
    );
    params.push(filters.abvMax);
  }
  if (filters.ratingMin != null) {
    where.push('q.avg_rating IS NOT NULL AND q.avg_rating >= ?');
    params.push(filters.ratingMin);
  }
  if (filters.priceMin != null) {
    where.push('q.avg_price IS NOT NULL AND q.avg_price >= ?');
    params.push(filters.priceMin);
  }
  if (filters.priceMax != null) {
    where.push('q.avg_price IS NOT NULL AND q.avg_price <= ?');
    params.push(filters.priceMax);
  }
  if (filters.year != null) {
    where.push('EXISTS (SELECT 1 FROM vintages v WHERE v.wine_id = q.id AND v.deleted_at IS NULL AND v.year = ?)');
    params.push(filters.year);
  }
  const orderBy =
    {
      name: 'q.name COLLATE NOCASE ASC',
      drink_until: 'q.nearest_drink_until IS NULL, q.nearest_drink_until ASC',
      avg_price: 'q.avg_price IS NULL, q.avg_price DESC',
      rating: 'q.avg_rating IS NULL, q.avg_rating DESC',
      vintage: 'q.max_year IS NULL, q.max_year DESC',
      new: 'q.created_at DESC',
    }[filters.sort ?? 'new'] ?? 'q.created_at DESC';
  const rows = db
    .prepare(`SELECT * FROM (${WINE_SELECT}) q WHERE ${where.join(' AND ')} ORDER BY ${orderBy} LIMIT 1000`)
    .all(...params) as WineSqlRow[];
  return rows.map(mapWine);
}

export function getWineRow(db: Db, userId: string, wineId: string): WineSqlRow {
  const row = db
    .prepare(
      `SELECT * FROM (${WINE_SELECT}) q WHERE q.id = ? AND q.id IN (SELECT id FROM wines WHERE user_id = ? AND deleted_at IS NULL)`,
    )
    .get(userId, wineId, userId) as WineSqlRow | undefined;
  if (!row) throw notFound('Wine not found');
  return row;
}

function syncWineDictionaries(db: Db, userId: string, wineId: string, input: WineInput): void {
  const linkKind = (kind: string, names: string[]) => {
    const ids = [...new Set(names.map((name) => ensureDictionary(db, userId, kind as any, name).id))];
    const placeholders = ids.map(() => '?').join(',');
    if (ids.length === 0) {
      db.prepare(
        `DELETE FROM wine_dictionary_links WHERE wine_id = ?
         AND dictionary_id IN (SELECT id FROM dictionaries WHERE user_id = ? AND kind = ?)`,
      ).run(wineId, userId, kind);
    } else {
      db.prepare(
        `DELETE FROM wine_dictionary_links WHERE wine_id = ?
         AND dictionary_id IN (SELECT id FROM dictionaries WHERE user_id = ? AND kind = ?)
         AND dictionary_id NOT IN (${placeholders})`,
      ).run(wineId, userId, kind, ...ids);
    }
    const insert = db.prepare('INSERT OR IGNORE INTO wine_dictionary_links (wine_id, dictionary_id) VALUES (?, ?)');
    for (const id of ids) insert.run(wineId, id);
  };
  linkKind('grape', input.grapes);
  linkKind('food', input.foods);
  linkKind('attribute', input.attributes);
  linkKind('source', input.sources);
  linkKind('vineyard', input.vineyards);
  const regionId = input.region ? ensureDictionary(db, userId, 'region', input.region).id : null;
  const appellationId = input.appellation ? ensureDictionary(db, userId, 'appellation', input.appellation).id : null;
  db.prepare('UPDATE wines SET region_id = ?, appellation_id = ? WHERE id = ? AND user_id = ?').run(
    regionId,
    appellationId,
    wineId,
    userId,
  );
  if (input.volumeMl != null) {
    ensureDictionary(db, userId, 'volume', `${input.volumeMl} мл`, { volumeMl: input.volumeMl });
  }
}

export function createWine(db: Db, userId: string, input: WineInput) {
  const id = newId();
  const now = nowIso();
  db.transaction(() => {
    db.prepare(
      `INSERT INTO wines (id, user_id, name, type, sweetness, volume_ml, country_code, source_note, note, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      userId,
      input.name,
      input.type,
      input.sweetness,
      input.volumeMl,
      input.countryCode,
      input.sourceNote,
      input.note,
      now,
      now,
    );
    syncWineDictionaries(db, userId, id, input);
    recordEvent(db, userId, 'wine_added', { wineId: id, wineName: input.name, note: input.note });
  })();
  return getWineDetail(db, userId, id);
}

export function updateWine(db: Db, userId: string, wineId: string, input: WineInput) {
  getWineRow(db, userId, wineId);
  db.transaction(() => {
    db.prepare(
      `UPDATE wines SET name = ?, type = ?, sweetness = ?, volume_ml = ?, country_code = ?, source_note = ?, note = ?, updated_at = ?
       WHERE id = ? AND user_id = ? AND deleted_at IS NULL`,
    ).run(
      input.name,
      input.type,
      input.sweetness,
      input.volumeMl,
      input.countryCode,
      input.sourceNote,
      input.note,
      nowIso(),
      wineId,
      userId,
    );
    syncWineDictionaries(db, userId, wineId, input);
  })();
  return getWineDetail(db, userId, wineId);
}

export function deleteWine(db: Db, userId: string, wineId: string): void {
  const wine = getWineRow(db, userId, wineId);
  db.transaction(() => {
    const vintages = db
      .prepare('SELECT * FROM vintages WHERE wine_id = ? AND user_id = ? AND deleted_at IS NULL')
      .all(wineId, userId) as Array<{ id: string; year: number }>;
    const now = nowIso();
    for (const vintage of vintages) {
      softDeleteVintageBottles(db, userId, vintage.id, wine.name, vintage.year, 'Вино удалено');
      db.prepare('UPDATE vintages SET deleted_at = ?, updated_at = ? WHERE id = ?').run(now, now, vintage.id);
      recordEvent(db, userId, 'vintage_deleted', {
        wineId,
        vintageId: vintage.id,
        wineName: wine.name,
        vintageYear: vintage.year,
        note: 'Вино удалено',
      });
    }
    db.prepare('UPDATE wines SET deleted_at = ?, updated_at = ? WHERE id = ? AND user_id = ?').run(
      now,
      now,
      wineId,
      userId,
    );
    recordEvent(db, userId, 'wine_deleted', { wineId, wineName: wine.name, note: 'Вино удалено' });
  })();
}

function softDeleteVintageBottles(
  db: Db,
  userId: string,
  vintageId: string,
  wineName: string,
  year: number,
  note: string,
): void {
  const full = db
    .prepare(
      `SELECT b.id, b.shelf_id, b.row_index, b.col_index, s.name AS shelf_name, s.row_labels, s.col_labels
       FROM bottles b LEFT JOIN shelves s ON s.id = b.shelf_id
       WHERE b.vintage_id = ? AND b.status IN ('closed','opened')`,
    )
    .all(vintageId) as Array<{
    id: string;
    shelf_id: string | null;
    row_index: number | null;
    col_index: number | null;
    shelf_name: string | null;
    row_labels: string | null;
    col_labels: string | null;
  }>;
  const now = nowIso();
  for (const bottle of full) {
    db.prepare("UPDATE bottles SET status = 'deleted', deleted_at = ?, updated_at = ? WHERE id = ?").run(
      now,
      now,
      bottle.id,
    );
    recordEvent(db, userId, 'bottle_deleted', {
      vintageId,
      bottleId: bottle.id,
      shelfId: bottle.shelf_id,
      wineName,
      vintageYear: year,
      shelfName: bottle.shelf_name,
      cellLabel: cellLabelFromRaw(bottle.row_labels, bottle.col_labels, bottle.row_index, bottle.col_index),
      note,
    });
  }
}

export function cellLabelFromRaw(
  rowLabelsRaw: string | null,
  colLabelsRaw: string | null,
  row: number | null,
  col: number | null,
): string | null {
  if (row == null || col == null) return null;
  const rowLabels = parseJsonArray<string>(rowLabelsRaw, []);
  const colLabels = parseJsonArray<string>(colLabelsRaw, []);
  const rowLabel = rowLabels[row]?.trim() || `#${row + 1}`;
  const colLabel = colLabels[col]?.trim() || `#${col + 1}`;
  return `${rowLabel} · ${colLabel}`;
}

export function getWineDetail(db: Db, userId: string, wineId: string) {
  const row = getWineRow(db, userId, wineId);
  const wine = mapWine(row);
  const links = db
    .prepare(
      `SELECT d.kind, d.name FROM wine_dictionary_links l JOIN dictionaries d ON d.id = l.dictionary_id
       WHERE l.wine_id = ? AND d.kind IN ('grape','food','attribute','source','vineyard') ORDER BY d.name COLLATE NOCASE`,
    )
    .all(wineId) as Array<{ kind: string; name: string }>;
  const group = (kind: string) => links.filter((link) => link.kind === kind).map((link) => link.name);
  const photos = (
    db
      .prepare('SELECT * FROM wine_photos WHERE wine_id = ? AND vintage_id IS NULL ORDER BY created_at')
      .all(wineId) as Array<{
      id: string;
      wine_id: string;
      vintage_id: string | null;
      kind: PhotoKind;
      created_at: string;
    }>
  ).map((p) => ({
    id: p.id,
    wineId: p.wine_id,
    vintageId: p.vintage_id,
    kind: p.kind,
    url: photoUrl(p.id),
    thumbUrl: photoUrl(p.id, true),
    createdAt: p.created_at,
  }));
  const vintageRows = db
    .prepare(
      `SELECT v.*, ${vintageAvgPriceSql('v')} AS avg_price,
        (SELECT COUNT(*) FROM bottles b WHERE b.vintage_id = v.id AND b.status IN ('closed','opened')) AS in_stock,
        (SELECT COUNT(*) FROM bottles b WHERE b.vintage_id = v.id AND b.status = 'closed') AS sealed_count,
        (SELECT COUNT(*) FROM bottles b WHERE b.vintage_id = v.id AND b.status = 'opened') AS opened_count
       FROM vintages v WHERE v.wine_id = ? AND v.deleted_at IS NULL ORDER BY v.year DESC`,
    )
    .all(wineId) as Array<{
    id: string;
    year: number;
    abv: number | null;
    barcode: string | null;
    price: number | null;
    drink_until: string | null;
    rating: number | null;
    comment: string | null;
    tasting_notes: string | null;
    ai_tasting_notes: string | null;
    avg_price: number | null;
    in_stock: number;
    sealed_count: number;
    opened_count: number;
    created_at: string;
  }>;
  const vintages = vintageRows.map((vintage) => {
    const vintagePhotos = (
      db.prepare('SELECT * FROM wine_photos WHERE vintage_id = ? ORDER BY created_at').all(vintage.id) as Array<{
        id: string;
        wine_id: string;
        vintage_id: string;
        kind: PhotoKind;
        created_at: string;
      }>
    ).map((p) => ({
      id: p.id,
      wineId: p.wine_id,
      vintageId: p.vintage_id,
      kind: p.kind,
      url: photoUrl(p.id),
      thumbUrl: photoUrl(p.id, true),
      createdAt: p.created_at,
    }));
    const bottleRows = db
      .prepare(
        `SELECT b.*, s.name AS shelf_name, s.row_labels, s.col_labels,
         (SELECT group_concat(d.name, char(31))
            FROM bottle_dictionary_links l JOIN dictionaries d ON d.id = l.dictionary_id
           WHERE l.bottle_id = b.id) AS source_names
         FROM bottles b LEFT JOIN shelves s ON s.id = b.shelf_id
         WHERE b.vintage_id = ?
         ORDER BY CASE b.status WHEN 'opened' THEN 0 WHEN 'closed' THEN 1 WHEN 'consumed' THEN 2 ELSE 3 END, b.created_at DESC`,
      )
      .all(vintage.id) as Array<{
      id: string;
      shelf_id: string | null;
      row_index: number | null;
      col_index: number | null;
      purchase_price: number | null;
      drink_until: string | null;
      source_note: string | null;
      source_names: string | null;
      status: string;
      opened_at: string | null;
      open_reason: string | null;
      opened_drink_by: string | null;
      consumed_at: string | null;
      deleted_at: string | null;
      created_at: string;
      shelf_name: string | null;
      row_labels: string | null;
      col_labels: string | null;
    }>;
    return {
      id: vintage.id,
      wineId,
      year: vintage.year,
      abv: vintage.abv,
      barcode: vintage.barcode,
      price: vintage.price,
      drinkUntil: vintage.drink_until,
      rating: vintage.rating,
      comment: vintage.comment,
      tastingNotes: vintage.tasting_notes,
      aiTastingNotes: vintage.ai_tasting_notes,
      avgPrice: vintage.avg_price == null ? null : Number(vintage.avg_price),
      inStock: vintage.in_stock,
      sealedCount: vintage.sealed_count,
      openedCount: vintage.opened_count,
      createdAt: vintage.created_at,
      photos: vintagePhotos,
      bottles: bottleRows.map((bottle) => {
        const effectivePrice = bottle.purchase_price ?? vintage.price;
        return {
          id: bottle.id,
          vintageId: vintage.id,
          shelfId: bottle.shelf_id,
          shelfName: bottle.shelf_name,
          rowIndex: bottle.row_index,
          colIndex: bottle.col_index,
          cellLabel: cellLabelFromRaw(bottle.row_labels, bottle.col_labels, bottle.row_index, bottle.col_index),
          purchasePrice: bottle.purchase_price,
          drinkUntil: bottle.drink_until,
          sources: splitSqlList(bottle.source_names),
          sourceNote: bottle.source_note ?? null,
          effectivePrice,
          effectiveDrinkUntil: bottle.drink_until ?? vintage.drink_until,
          status: bottle.status,
          openedAt: bottle.opened_at,
          openReason: bottle.open_reason,
          openedDrinkBy: bottle.opened_drink_by,
          consumedAt: bottle.consumed_at,
          deletedAt: bottle.deleted_at,
          createdAt: bottle.created_at,
        };
      }),
    };
  });
  const foodSuggestions = db
    .prepare('SELECT id, name FROM wine_food_suggestions WHERE wine_id = ? AND user_id = ? ORDER BY created_at')
    .all(wineId, userId) as Array<{ id: string; name: string }>;
  return {
    ...wine,
    grapes: group('grape'),
    foods: group('food'),
    attributes: group('attribute'),
    sources: group('source'),
    vineyards: group('vineyard'),
    photos,
    vintages,
    foodSuggestions,
  };
}

function getVintageRow(db: Db, userId: string, vintageId: string) {
  const row = db
    .prepare(
      `SELECT v.*, w.name AS wine_name, w.type AS wine_type, w.sweetness AS wine_sweetness, w.country_code, w.note AS wine_note,
         w.deleted_at AS wine_deleted_at, r.name AS region_name
       FROM vintages v JOIN wines w ON w.id = v.wine_id LEFT JOIN dictionaries r ON r.id = w.region_id
       WHERE v.id = ? AND v.user_id = ? AND v.deleted_at IS NULL AND w.deleted_at IS NULL`,
    )
    .get(vintageId, userId) as
    | {
        id: string;
        wine_id: string;
        year: number;
        abv: number | null;
        barcode: string | null;
        price: number | null;
        drink_until: string | null;
        rating: number | null;
        comment: string | null;
        tasting_notes: string | null;
        ai_tasting_notes: string | null;
        wine_name: string;
        wine_type: string;
        wine_sweetness: string;
        country_code: string | null;
        wine_note: string | null;
        region_name: string | null;
      }
    | undefined;
  if (!row) throw notFound('Vintage not found');
  return row;
}

export function createVintage(db: Db, userId: string, wineId: string, input: VintageInput) {
  getWineRow(db, userId, wineId);
  const id = newId();
  const now = nowIso();
  try {
    db.prepare(
      `INSERT INTO vintages (id, wine_id, user_id, year, abv, barcode, price, drink_until, rating, comment, tasting_notes, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      wineId,
      userId,
      input.year,
      input.abv,
      input.barcode,
      input.price,
      input.drinkUntil,
      input.rating,
      input.comment,
      input.tastingNotes,
      now,
      now,
    );
  } catch (error) {
    if (error instanceof Error && error.message.includes('UNIQUE')) {
      throw conflict('VINTAGE_YEAR_EXISTS', 'This wine already has a vintage for that year');
    }
    throw error;
  }
  return getWineDetail(db, userId, wineId);
}

export function updateVintage(db: Db, userId: string, vintageId: string, input: VintageInput) {
  const row = getVintageRow(db, userId, vintageId);
  try {
    db.prepare(
      `UPDATE vintages SET year = ?, abv = ?, barcode = ?, price = ?, drink_until = ?, rating = ?, comment = ?, tasting_notes = ?, updated_at = ?
       WHERE id = ? AND user_id = ?`,
    ).run(
      input.year,
      input.abv,
      input.barcode,
      input.price,
      input.drinkUntil,
      input.rating,
      input.comment,
      input.tastingNotes,
      nowIso(),
      vintageId,
      userId,
    );
  } catch (error) {
    if (error instanceof Error && error.message.includes('UNIQUE')) {
      throw conflict('VINTAGE_YEAR_EXISTS', 'This wine already has a vintage for that year');
    }
    throw error;
  }
  return getWineDetail(db, userId, row.wine_id);
}

export function deleteVintage(db: Db, userId: string, vintageId: string) {
  const row = getVintageRow(db, userId, vintageId);
  db.transaction(() => {
    const now = nowIso();
    softDeleteVintageBottles(db, userId, vintageId, row.wine_name, row.year, 'Винтаж удалён');
    db.prepare('UPDATE vintages SET deleted_at = ?, updated_at = ? WHERE id = ?').run(now, now, vintageId);
    recordEvent(db, userId, 'vintage_deleted', {
      wineId: row.wine_id,
      vintageId,
      wineName: row.wine_name,
      vintageYear: row.year,
      note: 'Винтаж удалён',
    });
  })();
  return getWineDetail(db, userId, row.wine_id);
}

export function updateVintageAiNotes(db: Db, userId: string, vintageId: string, aiTastingNotes: string | null) {
  getVintageRow(db, userId, vintageId);
  db.prepare('UPDATE vintages SET ai_tasting_notes = ?, updated_at = ? WHERE id = ? AND user_id = ?').run(
    aiTastingNotes,
    nowIso(),
    vintageId,
    userId,
  );
  return { vintageId, aiTastingNotes };
}

export function getVintageContext(db: Db, userId: string, vintageId: string) {
  const row = getVintageRow(db, userId, vintageId);
  const grapes = (
    db
      .prepare(
        `SELECT d.name FROM wine_dictionary_links l JOIN dictionaries d ON d.id = l.dictionary_id
         WHERE l.wine_id = ? AND d.kind = 'grape' ORDER BY d.name`,
      )
      .all(row.wine_id) as Array<{ name: string }>
  ).map((item) => item.name);
  const foods = (
    db
      .prepare(
        `SELECT d.name FROM wine_dictionary_links l JOIN dictionaries d ON d.id = l.dictionary_id
         WHERE l.wine_id = ? AND d.kind = 'food' ORDER BY d.name`,
      )
      .all(row.wine_id) as Array<{ name: string }>
  ).map((item) => item.name);
  return { ...row, grapes, foods };
}

export function getWineContext(db: Db, userId: string, wineId: string) {
  const wine = getWineRow(db, userId, wineId);
  const detail = getWineDetail(db, userId, wineId);
  return {
    id: wine.id,
    name: wine.name,
    type: wine.type,
    sweetness: wine.sweetness,
    country: wine.country_code,
    region: wine.region_name,
    grapes: detail.grapes,
    foods: detail.foods,
    note: wine.note,
  };
}

export function getBarcodeMatches(db: Db, userId: string, code: string) {
  const rows = db
    .prepare(
      `SELECT v.id AS vintage_id, v.year, v.barcode, v.price, v.rating, w.id AS wine_id, w.name AS wine_name,
        w.type AS wine_type, w.sweetness AS wine_sweetness, w.country_code,
        (SELECT COUNT(*) FROM bottles b WHERE b.vintage_id = v.id AND b.status IN ('closed','opened')) AS in_stock,
        (SELECT COUNT(*) FROM bottles b WHERE b.vintage_id = v.id AND b.status = 'closed') AS sealed_count,
        (SELECT COUNT(*) FROM bottles b WHERE b.vintage_id = v.id AND b.status = 'opened') AS opened_count
       FROM vintages v JOIN wines w ON w.id = v.wine_id
       WHERE v.user_id = ? AND v.barcode = ? AND v.deleted_at IS NULL AND w.deleted_at IS NULL
       ORDER BY v.year DESC`,
    )
    .all(userId, code.trim()) as Array<Record<string, unknown>>;
  return rows.map((row) => ({
    vintageId: row.vintage_id,
    wineId: row.wine_id,
    wineName: row.wine_name,
    wineType: row.wine_type,
    wineSweetness: row.wine_sweetness,
    countryCode: row.country_code,
    year: row.year,
    barcode: row.barcode,
    price: row.price,
    rating: row.rating,
    inStock: row.in_stock,
    sealedCount: row.sealed_count,
    openedCount: row.opened_count,
  }));
}

export function isWineDeleted(db: Db, wineId: string, userId: string): boolean {
  const row = db.prepare('SELECT deleted_at FROM wines WHERE id = ? AND user_id = ?').get(wineId, userId) as
    | { deleted_at: string | null }
    | undefined;
  if (!row) throw notFound('Wine not found');
  return Boolean(row.deleted_at);
}

export function bool(value: unknown): boolean {
  return asBool(value);
}

export function parseFilters(query: Record<string, unknown>): WineListFilters {
  const numberOrUndefined = (value: unknown) => {
    if (value == null || value === '') return undefined;
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : undefined;
  };
  const text = (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim() : undefined);
  return {
    search: text(query.search),
    availability: text(query.availability),
    type: text(query.type),
    country: text(query.country),
    grape: text(query.grape),
    food: text(query.food),
    attribute: text(query.attribute),
    abvMin: numberOrUndefined(query.abvMin),
    abvMax: numberOrUndefined(query.abvMax),
    ratingMin: numberOrUndefined(query.ratingMin),
    priceMin: numberOrUndefined(query.priceMin),
    priceMax: numberOrUndefined(query.priceMax),
    year: numberOrUndefined(query.year),
    sort: text(query.sort),
  };
}
