import type {
  BottleInput,
  BottleLocationInput,
  BottleUpdate,
  BulkBottlesInput,
  OpenBottleInput,
} from '@stassiewine/contracts';
import { type Db, newId, nowIso } from '../db';
import { badRequest, conflict, notFound } from '../errors';

import { addDays, dateInTimeZone, parseJsonArray, splitSqlList } from './common';
import { ensureDictionary } from './dictionaries';
import { recordEvent } from './history';
import type { ShelfRow } from './shelves';
import { getUserRow } from './users';
import { cellLabelFromRaw } from './wines';

interface BottleContext {
  id: string;
  user_id: string;
  vintage_id: string;
  shelf_id: string | null;
  row_index: number | null;
  col_index: number | null;
  purchase_price: number | null;
  drink_until: string | null;
  source_note: string | null;
  source_names: string | null;
  status: 'closed' | 'opened' | 'consumed' | 'deleted';
  opened_at: string | null;
  open_reason: string | null;
  opened_drink_by: string | null;
  consumed_at: string | null;
  deleted_at: string | null;
  created_at: string;
  wine_id: string;
  wine_name: string;
  year: number;
  vintage_price: number | null;
  vintage_drink_until: string | null;
  shelf_name: string | null;
  row_labels: string | null;
  col_labels: string | null;
}

const BOTTLE_SELECT = `
SELECT b.*, v.year, v.price AS vintage_price, v.drink_until AS vintage_drink_until,
  w.id AS wine_id, w.name AS wine_name, s.name AS shelf_name, s.row_labels, s.col_labels,
  (SELECT group_concat(d.name, char(31))
     FROM bottle_dictionary_links l JOIN dictionaries d ON d.id = l.dictionary_id
    WHERE l.bottle_id = b.id) AS source_names
FROM bottles b
JOIN vintages v ON v.id = b.vintage_id
JOIN wines w ON w.id = v.wine_id
LEFT JOIN shelves s ON s.id = b.shelf_id
`;

export function getBottleContext(db: Db, userId: string, bottleId: string): BottleContext {
  const row = db.prepare(`${BOTTLE_SELECT} WHERE b.id = ? AND b.user_id = ?`).get(bottleId, userId) as
    | BottleContext
    | undefined;
  if (!row) throw notFound('Bottle not found');
  return row;
}

export function mapBottle(row: BottleContext) {
  return {
    id: row.id,
    vintageId: row.vintage_id,
    wineId: row.wine_id,
    wineName: row.wine_name,
    year: row.year,
    shelfId: row.shelf_id,
    shelfName: row.shelf_name,
    rowIndex: row.row_index,
    colIndex: row.col_index,
    cellLabel: cellLabelFromRaw(row.row_labels, row.col_labels, row.row_index, row.col_index),
    purchasePrice: row.purchase_price,
    drinkUntil: row.drink_until,
    sources: splitSqlList(row.source_names),
    sourceNote: row.source_note ?? null,
    effectivePrice: row.purchase_price ?? row.vintage_price,
    effectiveDrinkUntil: row.drink_until ?? row.vintage_drink_until,
    status: row.status,
    openedAt: row.opened_at,
    openReason: row.open_reason,
    openedDrinkBy: row.opened_drink_by,
    consumedAt: row.consumed_at,
    deletedAt: row.deleted_at,
    createdAt: row.created_at,
  };
}

function activeVintage(db: Db, userId: string, vintageId: string) {
  const row = db
    .prepare(
      `SELECT v.id, v.year, v.price, w.id AS wine_id, w.name AS wine_name, w.deleted_at AS wine_deleted
       FROM vintages v JOIN wines w ON w.id = v.wine_id
       WHERE v.id = ? AND v.user_id = ? AND v.deleted_at IS NULL`,
    )
    .get(vintageId, userId) as
    | {
        id: string;
        year: number;
        price: number | null;
        wine_id: string;
        wine_name: string;
        wine_deleted: string | null;
      }
    | undefined;
  if (!row || row.wine_deleted) throw notFound('Vintage not found');
  return row;
}

interface CellResult {
  shelfId: string | null;
  rowIndex: number | null;
  colIndex: number | null;
  shelfName: string | null;
  cellLabel: string | null;
}

function validateCell(
  db: Db,
  userId: string,
  shelfId: string | null,
  rowIndex: number | null,
  colIndex: number | null,
  ignoreBottleId?: string,
): CellResult {
  if (!shelfId) return { shelfId: null, rowIndex: null, colIndex: null, shelfName: null, cellLabel: null };
  const shelf = db.prepare('SELECT * FROM shelves WHERE id = ? AND user_id = ?').get(shelfId, userId) as
    | ShelfRow
    | undefined;
  if (!shelf) throw notFound('Shelf not found');
  const hasGrid = shelf.rows > 0 && shelf.cols > 0;
  if (!hasGrid) {
    if (rowIndex != null || colIndex != null)
      throw badRequest('This shelf has no grid; bottles can only be placed without a cell');
    return { shelfId, rowIndex: null, colIndex: null, shelfName: shelf.name, cellLabel: null };
  }
  if ((rowIndex == null) !== (colIndex == null)) {
    throw badRequest('Both row and column are required to place a bottle in a cell');
  }
  if (rowIndex == null || colIndex == null) {
    return { shelfId, rowIndex: null, colIndex: null, shelfName: shelf.name, cellLabel: null };
  }
  if (rowIndex < 0 || colIndex < 0 || rowIndex >= shelf.rows || colIndex >= shelf.cols) {
    throw badRequest('Cell is outside the shelf grid');
  }
  const occupied = db
    .prepare(
      `SELECT id FROM bottles WHERE shelf_id = ? AND row_index = ? AND col_index = ?
       AND status IN ('closed','opened') AND id != ?`,
    )
    .get(shelfId, rowIndex, colIndex, ignoreBottleId ?? '') as { id: string } | undefined;
  if (occupied) throw conflict('CELL_OCCUPIED', 'This cell is already occupied');
  return {
    shelfId,
    rowIndex,
    colIndex,
    shelfName: shelf.name,
    cellLabel: cellLabelFromRaw(shelf.row_labels, shelf.col_labels, rowIndex, colIndex),
  };
}

function syncBottleSources(db: Db, userId: string, bottleId: string, names: string[]): void {
  const ids = [...new Set(names.map((name) => ensureDictionary(db, userId, 'source', name).id))];
  if (ids.length === 0) {
    db.prepare(
      `DELETE FROM bottle_dictionary_links WHERE bottle_id = ?
       AND dictionary_id IN (SELECT id FROM dictionaries WHERE user_id = ? AND kind = 'source')`,
    ).run(bottleId, userId);
  } else {
    const placeholders = ids.map(() => '?').join(',');
    db.prepare(
      `DELETE FROM bottle_dictionary_links WHERE bottle_id = ?
       AND dictionary_id IN (SELECT id FROM dictionaries WHERE user_id = ? AND kind = 'source')
       AND dictionary_id NOT IN (${placeholders})`,
    ).run(bottleId, userId, ...ids);
  }
  const insert = db.prepare('INSERT OR IGNORE INTO bottle_dictionary_links (bottle_id, dictionary_id) VALUES (?, ?)');
  for (const id of ids) insert.run(bottleId, id);
}

function insertBottleRow(
  db: Db,
  userId: string,
  vintage: { id: string; year: number; price: number | null; wine_id: string; wine_name: string },
  input: Pick<BottleInput, 'purchasePrice' | 'drinkUntil' | 'sourceNote'>,
  cell: CellResult,
  type: 'bottle_added',
  note?: string | null,
): string {
  const id = newId();
  const now = nowIso();
  try {
    db.prepare(
      `INSERT INTO bottles (id, vintage_id, user_id, shelf_id, row_index, col_index, purchase_price, drink_until, source_note, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'closed', ?, ?)`,
    ).run(
      id,
      vintage.id,
      userId,
      cell.shelfId,
      cell.rowIndex,
      cell.colIndex,
      input.purchasePrice ?? null,
      input.drinkUntil ?? null,
      input.sourceNote ?? null,
      now,
      now,
    );
  } catch (error) {
    if (error instanceof Error && error.message.includes('UNIQUE')) {
      throw conflict('CELL_OCCUPIED', 'This cell is already occupied');
    }
    throw error;
  }
  recordEvent(db, userId, type, {
    wineId: vintage.wine_id,
    vintageId: vintage.id,
    bottleId: id,
    shelfId: cell.shelfId,
    wineName: vintage.wine_name,
    vintageYear: vintage.year,
    shelfName: cell.shelfName,
    cellLabel: cell.cellLabel,
    note: note ?? null,
  });
  return id;
}

export function listUnplacedBottles(db: Db, userId: string, shelfId?: string | null) {
  const rows = db
    .prepare(
      `${BOTTLE_SELECT}
       WHERE b.user_id = ? AND b.status IN ('closed','opened')
         AND v.deleted_at IS NULL AND w.deleted_at IS NULL
         AND (b.shelf_id IS NULL OR (b.shelf_id = ? AND b.row_index IS NULL AND b.col_index IS NULL))
       ORDER BY w.name COLLATE NOCASE ASC, v.year DESC, b.created_at ASC`,
    )
    .all(userId, shelfId ?? '') as BottleContext[];
  return rows.map(mapBottle);
}

export function addBottle(db: Db, userId: string, input: BottleInput) {
  const vintage = activeVintage(db, userId, input.vintageId);
  let bottleId = '';
  db.transaction(() => {
    const cell = validateCell(db, userId, input.shelfId, input.rowIndex, input.colIndex);
    bottleId = insertBottleRow(db, userId, vintage, input, cell, 'bottle_added');
    syncBottleSources(db, userId, bottleId, input.sources ?? []);
  })();
  return mapBottle(getBottleContext(db, userId, bottleId));
}

export function bulkAddBottles(db: Db, userId: string, input: BulkBottlesInput) {
  const vintage = activeVintage(db, userId, input.vintageId);
  const createdIds: string[] = [];
  const bottleDetails = {
    purchasePrice: input.purchasePrice ?? null,
    drinkUntil: input.drinkUntil ?? null,
    sourceNote: input.sourceNote ?? null,
  };
  const sources = input.sources ?? [];
  db.transaction(() => {
    let shelf: ShelfRow | undefined;
    if (input.shelfId) {
      shelf = db.prepare('SELECT * FROM shelves WHERE id = ? AND user_id = ?').get(input.shelfId, userId) as
        | ShelfRow
        | undefined;
      if (!shelf) throw notFound('Shelf not found');
    }
    if (shelf && shelf.rows > 0 && shelf.cols > 0) {
      const occupiedRows = db
        .prepare(
          `SELECT row_index, col_index FROM bottles WHERE shelf_id = ? AND row_index IS NOT NULL AND col_index IS NOT NULL
           AND status IN ('closed','opened')`,
        )
        .all(shelf.id) as Array<{ row_index: number; col_index: number }>;
      const occupied = new Set(occupiedRows.map((cell) => `${cell.row_index}:${cell.col_index}`));
      const freeCells: Array<{ row: number; col: number }> = [];
      for (let row = 0; row < shelf.rows && freeCells.length < input.count; row += 1) {
        for (let col = 0; col < shelf.cols && freeCells.length < input.count; col += 1) {
          if (!occupied.has(`${row}:${col}`)) freeCells.push({ row, col });
        }
      }
      for (const cell of freeCells) {
        const result = validateCell(db, userId, shelf.id, cell.row, cell.col);
        createdIds.push(insertBottleRow(db, userId, vintage, bottleDetails, result, 'bottle_added'));
      }
    } else {
      const cell: CellResult = {
        shelfId: shelf?.id ?? null,
        rowIndex: null,
        colIndex: null,
        shelfName: shelf?.name ?? null,
        cellLabel: null,
      };
      for (let index = 0; index < input.count; index += 1) {
        createdIds.push(insertBottleRow(db, userId, vintage, bottleDetails, cell, 'bottle_added'));
      }
    }
    for (const bottleId of createdIds) syncBottleSources(db, userId, bottleId, sources);
  })();
  return { requested: input.count, created: createdIds.length, bottleIds: createdIds };
}

function eventContextFor(row: BottleContext) {
  return {
    wineId: row.wine_id,
    vintageId: row.vintage_id,
    bottleId: row.id,
    shelfId: row.shelf_id,
    wineName: row.wine_name,
    vintageYear: row.year,
    shelfName: row.shelf_name,
    cellLabel: cellLabelFromRaw(row.row_labels, row.col_labels, row.row_index, row.col_index),
  };
}

export function openBottle(db: Db, userId: string, bottleId: string, input: OpenBottleInput) {
  const row = getBottleContext(db, userId, bottleId);
  if (row.status !== 'closed') throw conflict('INVALID_BOTTLE_STATE', 'Only a closed bottle can be opened');
  const user = getUserRow(db, userId);
  const today = dateInTimeZone(new Date(), user.timezone);
  const openedOn = input.openedOn ?? today;
  if (openedOn > today) throw badRequest('Bottle cannot be opened in the future');
  const now = nowIso();
  const openedAt = openedOn === today ? now : `${openedOn}T12:00:00.000Z`;
  const drinkBy = addDays(openedOn, input.days ?? 3);
  db.transaction(() => {
    db.prepare(
      `UPDATE bottles SET status = 'opened', opened_at = ?, open_reason = ?, opened_drink_by = ?, updated_at = ? WHERE id = ?`,
    ).run(openedAt, input.reason, drinkBy, now, bottleId);
    recordEvent(db, userId, 'bottle_opened', {
      ...eventContextFor(row),
      note: input.reason ? `${input.reason} (выпить до ${drinkBy})` : `Выпить до ${drinkBy}`,
    });
  })();
  return mapBottle(getBottleContext(db, userId, bottleId));
}

export function consumeBottle(
  db: Db,
  userId: string,
  bottleId: string,
  note?: string | null,
  consumedOn?: string | null,
) {
  const row = getBottleContext(db, userId, bottleId);
  if (row.status !== 'closed' && row.status !== 'opened') {
    throw conflict('INVALID_BOTTLE_STATE', 'Bottle is not in stock');
  }
  const user = getUserRow(db, userId);
  const today = dateInTimeZone(new Date(), user.timezone);
  if (consumedOn && consumedOn > today) throw badRequest('Bottle cannot be consumed in the future');
  const now = nowIso();
  const consumedAt = consumedOn && consumedOn !== today ? `${consumedOn}T12:00:00.000Z` : now;
  db.transaction(() => {
    db.prepare("UPDATE bottles SET status = 'consumed', consumed_at = ?, updated_at = ? WHERE id = ?").run(
      consumedAt,
      now,
      bottleId,
    );
    recordEvent(db, userId, 'bottle_consumed', { ...eventContextFor(row), note: note ?? null });
  })();
  return mapBottle(getBottleContext(db, userId, bottleId));
}

export function cancelOpenBottle(db: Db, userId: string, bottleId: string) {
  const row = getBottleContext(db, userId, bottleId);
  if (row.status !== 'opened') throw conflict('INVALID_BOTTLE_STATE', 'Bottle is not opened');
  const now = nowIso();
  db.transaction(() => {
    db.prepare(
      `UPDATE bottles SET status = 'closed', opened_at = NULL, open_reason = NULL, opened_drink_by = NULL, updated_at = ? WHERE id = ?`,
    ).run(now, bottleId);
    recordEvent(db, userId, 'bottle_open_cancelled', eventContextFor(row));
  })();
  return mapBottle(getBottleContext(db, userId, bottleId));
}

export function deleteBottle(db: Db, userId: string, bottleId: string, note?: string | null) {
  const row = getBottleContext(db, userId, bottleId);
  if (row.status !== 'closed' && row.status !== 'opened') {
    throw conflict('INVALID_BOTTLE_STATE', 'Only an in-stock bottle can be deleted');
  }
  const now = nowIso();
  db.transaction(() => {
    db.prepare("UPDATE bottles SET status = 'deleted', deleted_at = ?, updated_at = ? WHERE id = ?").run(
      now,
      now,
      bottleId,
    );
    recordEvent(db, userId, 'bottle_deleted', { ...eventContextFor(row), note: note ?? null });
  })();
  return { id: bottleId, deleted: true };
}

export function updateBottle(db: Db, userId: string, bottleId: string, input: BottleUpdate) {
  const row = getBottleContext(db, userId, bottleId);
  if (input.openedDrinkBy !== undefined && row.status !== 'opened') {
    throw conflict('INVALID_BOTTLE_STATE', 'Only an opened bottle can have a finish date');
  }
  db.transaction(() => {
    if (input.openedDrinkBy !== undefined) {
      db.prepare('UPDATE bottles SET opened_drink_by = ?, updated_at = ? WHERE id = ? AND user_id = ?').run(
        input.openedDrinkBy,
        nowIso(),
        bottleId,
        userId,
      );
    }
    db.prepare(
      `UPDATE bottles SET purchase_price = ?, drink_until = ?, source_note = ?, updated_at = ?
       WHERE id = ? AND user_id = ?`,
    ).run(
      input.purchasePrice,
      input.drinkUntil,
      input.sourceNote !== undefined ? input.sourceNote : (row.source_note ?? null),
      nowIso(),
      bottleId,
      userId,
    );
    if (input.sources !== undefined) {
      syncBottleSources(db, userId, bottleId, input.sources ?? []);
    }
  })();
  return mapBottle(getBottleContext(db, userId, bottleId));
}

export function moveBottle(db: Db, userId: string, bottleId: string, input: BottleLocationInput) {
  const row = getBottleContext(db, userId, bottleId);
  if (row.status !== 'closed' && row.status !== 'opened') {
    throw conflict('INVALID_BOTTLE_STATE', 'Only an in-stock bottle can be moved');
  }
  const target = validateCell(db, userId, input.shelfId, input.rowIndex, input.colIndex, bottleId);
  const same =
    row.shelf_id === target.shelfId && row.row_index === target.rowIndex && row.col_index === target.colIndex;
  if (same) return mapBottle(row);
  db.transaction(() => {
    db.prepare(
      'UPDATE bottles SET shelf_id = ?, row_index = ?, col_index = ?, updated_at = ? WHERE id = ? AND user_id = ?',
    ).run(target.shelfId, target.rowIndex, target.colIndex, nowIso(), bottleId, userId);
    recordEvent(db, userId, 'bottle_moved', {
      wineId: row.wine_id,
      vintageId: row.vintage_id,
      bottleId: row.id,
      shelfId: target.shelfId,
      wineName: row.wine_name,
      vintageYear: row.year,
      shelfName: target.shelfName,
      cellLabel: target.cellLabel,
      note: target.shelfName ? 'Бутылка перемещена' : 'Бутылка снята с полки',
    });
  })();
  return mapBottle(getBottleContext(db, userId, bottleId));
}

export function cellLabelsForShelf(rowLabels: string, colLabels: string, rows: number, cols: number) {
  const parsedRows = parseJsonArray<string>(rowLabels, []);
  const parsedCols = parseJsonArray<string>(colLabels, []);
  return { rows: parsedRows.slice(0, rows), cols: parsedCols.slice(0, cols) };
}

export { badRequest };
