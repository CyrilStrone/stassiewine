import type { HistoryEventType } from '@stassiewine/contracts';
import { type Db, newId, nowIso } from '../db';

export interface HistoryContext {
  wineId?: string | null;
  vintageId?: string | null;
  bottleId?: string | null;
  shelfId?: string | null;
  wineName: string;
  vintageYear?: number | null;
  shelfName?: string | null;
  cellLabel?: string | null;
  note?: string | null;
}

export function recordEvent(db: Db, userId: string, type: HistoryEventType, ctx: HistoryContext): void {
  db.prepare(
    `INSERT INTO history_events
      (id, user_id, type, wine_id, vintage_id, bottle_id, shelf_id, wine_name, vintage_year, shelf_name, cell_label, note, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    newId(),
    userId,
    type,
    ctx.wineId ?? null,
    ctx.vintageId ?? null,
    ctx.bottleId ?? null,
    ctx.shelfId ?? null,
    ctx.wineName,
    ctx.vintageYear ?? null,
    ctx.shelfName ?? null,
    ctx.cellLabel ?? null,
    ctx.note ?? null,
    nowIso(),
  );
}

interface HistoryRow {
  id: string;
  type: HistoryEventType;
  wine_id: string | null;
  vintage_id: string | null;
  bottle_id: string | null;
  shelf_id: string | null;
  wine_name: string;
  vintage_year: number | null;
  shelf_name: string | null;
  cell_label: string | null;
  note: string | null;
  created_at: string;
}

export function listHistory(
  db: Db,
  userId: string,
  filters: { type?: string; shelfId?: string; limit?: number; offset?: number } = {},
) {
  const where: string[] = ['user_id = ?'];
  const params: unknown[] = [userId];
  if (filters.type) {
    where.push('type = ?');
    params.push(filters.type);
  }
  if (filters.shelfId) {
    where.push('shelf_id = ?');
    params.push(filters.shelfId);
  }
  const limit = Math.min(Math.max(filters.limit ?? 100, 1), 300);
  const offset = Math.max(filters.offset ?? 0, 0);
  const total = (
    db.prepare(`SELECT COUNT(*) AS count FROM history_events WHERE ${where.join(' AND ')}`).get(...params) as {
      count: number;
    }
  ).count;
  const rows = db
    .prepare(
      `SELECT * FROM history_events WHERE ${where.join(' AND ')} ORDER BY created_at DESC, rowid DESC LIMIT ? OFFSET ?`,
    )
    .all(...params, limit, offset) as HistoryRow[];
  return {
    total,
    items: rows.map((row) => ({
      id: row.id,
      type: row.type,
      wineId: row.wine_id,
      vintageId: row.vintage_id,
      bottleId: row.bottle_id,
      shelfId: row.shelf_id,
      wineName: row.wine_name,
      vintageYear: row.vintage_year,
      shelfName: row.shelf_name,
      cellLabel: row.cell_label,
      note: row.note,
      createdAt: row.created_at,
    })),
  };
}
