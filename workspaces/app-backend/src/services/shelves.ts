import type { ShelfInput } from '@stassiewine/contracts';
import { type Db, newId, nowIso } from '../db';
import { conflict, notFound } from '../errors';
import { parseJsonArray, splitSqlList } from './common';
import { recordEvent } from './history';
import { photoUrl } from './photos';

export interface ShelfRow {
  id: string;
  user_id: string;
  name: string;
  description: string | null;
  location: string | null;
  rows: number;
  cols: number;
  row_labels: string;
  col_labels: string;
  transpose: number;
  created_at: string;
  updated_at: string;
}

function normalizeLabels(labels: string[], count: number): string[] {
  return Array.from({ length: count }, (_, index) => (labels[index] ?? '').trim());
}

export function mapShelf(row: ShelfRow) {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    location: row.location,
    rows: row.rows,
    cols: row.cols,
    rowLabels: normalizeLabels(parseJsonArray<string>(row.row_labels, []), row.rows),
    colLabels: normalizeLabels(parseJsonArray<string>(row.col_labels, []), row.cols),
    transpose: Boolean(row.transpose),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function getShelfRow(db: Db, userId: string, shelfId: string): ShelfRow {
  const row = db.prepare('SELECT * FROM shelves WHERE id = ? AND user_id = ?').get(shelfId, userId) as
    | ShelfRow
    | undefined;
  if (!row) throw notFound('Shelf not found');
  return row;
}

export function listShelves(db: Db, userId: string) {
  const rows = db
    .prepare(
      `SELECT s.*,
        (SELECT COUNT(*) FROM bottles b WHERE b.shelf_id = s.id AND b.status IN ('closed','opened')) AS active_count,
        (SELECT COUNT(*) FROM bottles b WHERE b.shelf_id = s.id AND b.status = 'closed') AS sealed_count,
        (SELECT COUNT(*) FROM bottles b WHERE b.shelf_id = s.id AND b.status = 'opened') AS opened_count
       FROM shelves s WHERE s.user_id = ? ORDER BY s.created_at ASC`,
    )
    .all(userId) as Array<ShelfRow & { active_count: number; sealed_count: number; opened_count: number }>;
  return rows.map((row) => ({
    ...mapShelf(row),
    activeCount: row.active_count,
    sealedCount: row.sealed_count,
    openedCount: row.opened_count,
    capacity: row.rows * row.cols,
  }));
}

export function createShelf(db: Db, userId: string, input: ShelfInput) {
  const id = newId();
  const now = nowIso();
  db.prepare(
    `INSERT INTO shelves (id, user_id, name, description, location, rows, cols, row_labels, col_labels, transpose, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    userId,
    input.name,
    input.description,
    input.location,
    input.rows,
    input.cols,
    JSON.stringify(normalizeLabels(input.rowLabels, input.rows)),
    JSON.stringify(normalizeLabels(input.colLabels, input.cols)),
    input.transpose ? 1 : 0,
    now,
    now,
  );
  return mapShelf(getShelfRow(db, userId, id));
}

export function updateShelf(db: Db, userId: string, shelfId: string, input: ShelfInput) {
  getShelfRow(db, userId, shelfId);
  const activeOutside = db
    .prepare(
      `SELECT COUNT(*) AS count FROM bottles WHERE shelf_id = ? AND status IN ('closed','opened')
       AND (row_index >= ? OR col_index >= ?)`,
    )
    .get(shelfId, input.rows, input.cols) as { count: number };
  if (input.rows === 0 && activeOutside.count > 0) {
    throw conflict('SHELF_HAS_PLACED_BOTTLES', 'Cannot remove the grid while bottles are placed in cells');
  }
  if (activeOutside.count > 0) {
    throw conflict('SHELF_CELLS_OUT_OF_BOUNDS', 'Some placed bottles do not fit the new grid');
  }
  db.prepare(
    `UPDATE shelves SET name = ?, description = ?, location = ?, rows = ?, cols = ?, row_labels = ?, col_labels = ?, transpose = ?, updated_at = ?
     WHERE id = ? AND user_id = ?`,
  ).run(
    input.name,
    input.description,
    input.location,
    input.rows,
    input.cols,
    JSON.stringify(normalizeLabels(input.rowLabels, input.rows)),
    JSON.stringify(normalizeLabels(input.colLabels, input.cols)),
    input.transpose ? 1 : 0,
    nowIso(),
    shelfId,
    userId,
  );
  return mapShelf(getShelfRow(db, userId, shelfId));
}

export function deleteShelf(db: Db, userId: string, shelfId: string): void {
  const shelf = getShelfRow(db, userId, shelfId);
  const count = (db.prepare('SELECT COUNT(*) AS count FROM shelves WHERE user_id = ?').get(userId) as { count: number })
    .count;
  if (count <= 1) throw conflict('LAST_SHELF', 'Cannot delete the last shelf');
  db.transaction(() => {
    const placed = db
      .prepare(
        `SELECT b.id, b.vintage_id, v.year, w.id AS wine_id, w.name AS wine_name
         FROM bottles b JOIN vintages v ON v.id = b.vintage_id JOIN wines w ON w.id = v.wine_id
         WHERE b.shelf_id = ? AND b.status IN ('closed','opened')`,
      )
      .all(shelfId) as Array<{ id: string; vintage_id: string; year: number; wine_id: string; wine_name: string }>;
    db.prepare(
      `UPDATE bottles SET shelf_id = NULL, row_index = NULL, col_index = NULL, updated_at = ?
       WHERE shelf_id = ? AND status IN ('closed','opened')`,
    ).run(nowIso(), shelfId);
    for (const bottle of placed) {
      recordEvent(db, userId, 'bottle_moved', {
        wineId: bottle.wine_id,
        vintageId: bottle.vintage_id,
        bottleId: bottle.id,
        wineName: bottle.wine_name,
        vintageYear: bottle.year,
        note: `Полка «${shelf.name}» удалена, бутылка снята с сетки`,
      });
    }
    db.prepare('DELETE FROM shelves WHERE id = ? AND user_id = ?').run(shelfId, userId);
  })();
}

export function getShelfDetail(db: Db, userId: string, shelfId: string) {
  const shelf = getShelfRow(db, userId, shelfId);
  const bottles = db
    .prepare(
      `SELECT b.*, v.year, v.rating, v.drink_until AS vintage_drink_until,
        w.id AS wine_id, w.name AS wine_name, w.type AS wine_type, w.sweetness AS wine_sweetness,
        (SELECT p.id FROM wine_photos p WHERE p.wine_id = w.id AND p.vintage_id IS NULL
          ORDER BY CASE p.kind WHEN 'face' THEN 0 WHEN 'front_label' THEN 1 ELSE 2 END, p.created_at LIMIT 1) AS photo_id,
        (SELECT group_concat(d.name, char(31))
           FROM bottle_dictionary_links l JOIN dictionaries d ON d.id = l.dictionary_id
          WHERE l.bottle_id = b.id) AS source_names
       FROM bottles b JOIN vintages v ON v.id = b.vintage_id JOIN wines w ON w.id = v.wine_id
       WHERE b.shelf_id = ? AND b.status IN ('closed','opened') AND v.deleted_at IS NULL AND w.deleted_at IS NULL
       ORDER BY (b.row_index IS NULL), b.row_index, b.col_index, b.created_at`,
    )
    .all(shelfId) as Array<Record<string, any>>;
  return {
    ...mapShelf(shelf),
    bottles: bottles.map((bottle) => ({
      id: bottle.id,
      vintageId: bottle.vintage_id,
      wineId: bottle.wine_id,
      wineName: bottle.wine_name,
      wineType: bottle.wine_type,
      wineSweetness: bottle.wine_sweetness,
      year: bottle.year,
      rating: bottle.rating,
      status: bottle.status,
      rowIndex: bottle.row_index,
      colIndex: bottle.col_index,
      purchasePrice: bottle.purchase_price ?? null,
      drinkUntil: bottle.drink_until ?? null,
      effectiveDrinkUntil: bottle.drink_until ?? bottle.vintage_drink_until ?? null,
      sources: splitSqlList(bottle.source_names),
      sourceNote: bottle.source_note ?? null,
      openedAt: bottle.opened_at,
      openReason: bottle.open_reason,
      openedDrinkBy: bottle.opened_drink_by,
      photoUrl: bottle.photo_id ? photoUrl(bottle.photo_id, true) : null,
    })),
  };
}
