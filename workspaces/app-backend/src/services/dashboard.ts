import type { Db } from '../db';
import { addDays, dateInTimeZone } from './common';
import { listHistory } from './history';

export function getDashboard(db: Db, userId: string, timezone = 'UTC') {
  const today = dateInTimeZone(new Date(), timezone);
  const soonLimit = addDays(today, 30);
  const wineCount = (
    db.prepare('SELECT COUNT(*) AS count FROM wines WHERE user_id = ? AND deleted_at IS NULL').get(userId) as {
      count: number;
    }
  ).count;
  const bottleCount = (
    db
      .prepare(
        `SELECT COUNT(*) AS count FROM bottles b
         JOIN vintages v ON v.id = b.vintage_id JOIN wines w ON w.id = v.wine_id
         WHERE b.user_id = ? AND b.status IN ('closed','opened') AND v.deleted_at IS NULL AND w.deleted_at IS NULL`,
      )
      .get(userId) as { count: number }
  ).count;
  const countries = (
    db
      .prepare(
        'SELECT COUNT(DISTINCT country_code) AS count FROM wines WHERE user_id = ? AND deleted_at IS NULL AND country_code IS NOT NULL',
      )
      .get(userId) as { count: number }
  ).count;
  const valueRow = db
    .prepare(
      `SELECT COALESCE(SUM(COALESCE(b.purchase_price, v.price)), 0) AS total
       FROM bottles b JOIN vintages v ON v.id = b.vintage_id JOIN wines w ON w.id = v.wine_id
       WHERE b.user_id = ? AND b.status IN ('closed','opened') AND v.deleted_at IS NULL AND w.deleted_at IS NULL`,
    )
    .get(userId) as { total: number };
  const extreme = (order: 'ASC' | 'DESC') =>
    db
      .prepare(
        `SELECT v.year, w.id AS wine_id, w.name AS wine_name
         FROM vintages v JOIN wines w ON w.id = v.wine_id
         WHERE w.user_id = ? AND v.deleted_at IS NULL AND w.deleted_at IS NULL
           AND EXISTS (SELECT 1 FROM bottles b WHERE b.vintage_id = v.id AND b.status IN ('closed','opened'))
         ORDER BY v.year ${order} LIMIT 1`,
      )
      .get(userId) as { year: number; wine_id: string; wine_name: string } | undefined;
  const oldest = extreme('ASC');
  const youngest = extreme('DESC');
  // Для открытой бутылки актуальный дедлайн — «допить до», а не дата винтажа.
  const deadline =
    "CASE WHEN b.status = 'opened' AND b.opened_drink_by IS NOT NULL THEN b.opened_drink_by ELSE COALESCE(b.drink_until, v.drink_until) END";
  const soon = db
    .prepare(
      `SELECT b.id AS bottle_id, v.id AS vintage_id, w.id AS wine_id, w.name AS wine_name, v.year,
              ${deadline} AS drink_until, b.status,
              b.opened_drink_by, b.open_reason, s.name AS shelf_name, b.row_index, b.col_index, s.row_labels, s.col_labels
       FROM bottles b JOIN vintages v ON v.id = b.vintage_id JOIN wines w ON w.id = v.wine_id
       LEFT JOIN shelves s ON s.id = b.shelf_id
       WHERE b.user_id = ? AND b.status IN ('closed','opened') AND v.deleted_at IS NULL AND w.deleted_at IS NULL
         AND (${deadline}) IS NOT NULL
         AND (${deadline}) <= ?
       ORDER BY (${deadline}) ASC LIMIT 100`,
    )
    .all(userId, soonLimit) as Array<Record<string, any>>;
  const opened = db
    .prepare(
      `SELECT b.id AS bottle_id, v.id AS vintage_id, w.id AS wine_id, w.name AS wine_name, v.year,
              b.opened_at, b.open_reason, b.opened_drink_by
       FROM bottles b JOIN vintages v ON v.id = b.vintage_id JOIN wines w ON w.id = v.wine_id
       WHERE b.user_id = ? AND b.status = 'opened' AND v.deleted_at IS NULL AND w.deleted_at IS NULL
       ORDER BY b.opened_drink_by ASC LIMIT 50`,
    )
    .all(userId) as Array<Record<string, any>>;
  return {
    today,
    wineCount,
    bottleCount,
    countries,
    totalStockValue: Number(valueRow.total ?? 0),
    oldest: oldest ? { year: oldest.year, wineId: oldest.wine_id, wineName: oldest.wine_name } : null,
    youngest: youngest ? { year: youngest.year, wineId: youngest.wine_id, wineName: youngest.wine_name } : null,
    soon: soon.map((row) => ({
      bottleId: row.bottle_id,
      vintageId: row.vintage_id,
      wineId: row.wine_id,
      wineName: row.wine_name,
      year: row.year,
      drinkUntil: row.drink_until,
      daysLeft: Math.round(
        (Date.parse(`${row.drink_until}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000,
      ),
      status: row.status,
      shelfName: row.shelf_name,
      cellLabel:
        row.row_index != null && row.col_index != null
          ? `${parseLabels(row.row_labels)[row.row_index] || `#${row.row_index + 1}`} · ${
              parseLabels(row.col_labels)[row.col_index] || `#${row.col_index + 1}`
            }`
          : null,
    })),
    opened: opened.map((row) => ({
      bottleId: row.bottle_id,
      vintageId: row.vintage_id,
      wineId: row.wine_id,
      wineName: row.wine_name,
      year: row.year,
      openedAt: row.opened_at,
      openReason: row.open_reason,
      drinkBy: row.opened_drink_by,
      overdue: row.opened_drink_by ? row.opened_drink_by <= today : false,
    })),
    recent: listHistory(db, userId, { limit: 8 }).items,
  };
}

function parseLabels(raw: unknown): string[] {
  if (typeof raw !== 'string') return [];
  try {
    const value = JSON.parse(raw);
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

export function getMapData(db: Db, userId: string) {
  const rows = db
    .prepare(
      `SELECT w.country_code AS country_code,
              COUNT(DISTINCT w.id) AS wines,
              COUNT(DISTINCT CASE WHEN b.status IN ('closed','opened') THEN b.id END) AS bottles,
              AVG(CASE WHEN v.rating IS NOT NULL THEN v.rating END) AS avg_rating
       FROM wines w
       LEFT JOIN vintages v ON v.wine_id = w.id AND v.deleted_at IS NULL
       LEFT JOIN bottles b ON b.vintage_id = v.id
       WHERE w.user_id = ? AND w.deleted_at IS NULL AND w.country_code IS NOT NULL
       GROUP BY w.country_code ORDER BY wines DESC, w.country_code ASC`,
    )
    .all(userId) as Array<{ country_code: string; wines: number; bottles: number; avg_rating: number | null }>;
  return rows.map((row) => ({
    countryCode: row.country_code,
    wines: row.wines,
    bottles: row.bottles,
    avgRating: row.avg_rating == null ? null : Number(row.avg_rating),
  }));
}
