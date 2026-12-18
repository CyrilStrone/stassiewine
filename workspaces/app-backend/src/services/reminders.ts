import { type Db, newId, nowIso } from '../db';
import type { Mailer } from '../mailer';
import { addDays, dateInTimeZone } from './common';
import { getUserRow } from './users';

export interface ReminderSummary {
  usersChecked: number;
  emailsSent: number;
  items: number;
  skippedNoSmtp: boolean;
}

interface ReminderItem {
  kind: 'drink_before' | 'opened_due';
  entityId: string;
  dueDate: string;
  wineName: string;
  year: number;
  detail: string;
}

function escapeHtml(value: string): string {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}

export async function collectReminderItems(
  db: Db,
  userId: string,
  timezone: string,
  now: Date,
): Promise<ReminderItem[]> {
  const today = dateInTimeZone(now, timezone);
  const twoWeeks = addDays(today, 14);
  const drinkBefore = db
    .prepare(
      `SELECT b.id, COALESCE(b.drink_until, v.drink_until) AS due_date, w.name AS wine_name, v.year
       FROM bottles b JOIN vintages v ON v.id = b.vintage_id JOIN wines w ON w.id = v.wine_id
       WHERE b.user_id = ? AND b.status IN ('closed','opened') AND v.deleted_at IS NULL AND w.deleted_at IS NULL
         AND COALESCE(b.drink_until, v.drink_until) = ?
         AND NOT EXISTS (SELECT 1 FROM reminder_deliveries d WHERE d.kind = 'drink_before' AND d.entity_id = b.id AND d.due_date = COALESCE(b.drink_until, v.drink_until))`,
    )
    .all(userId, twoWeeks) as Array<{ id: string; due_date: string; wine_name: string; year: number }>;
  const openedDue = db
    .prepare(
      `SELECT b.id, b.opened_drink_by AS due_date, w.name AS wine_name, v.year, b.open_reason
       FROM bottles b JOIN vintages v ON v.id = b.vintage_id JOIN wines w ON w.id = v.wine_id
       WHERE b.user_id = ? AND b.status = 'opened' AND v.deleted_at IS NULL AND w.deleted_at IS NULL
         AND b.opened_drink_by IS NOT NULL AND b.opened_drink_by <= ?
         AND NOT EXISTS (SELECT 1 FROM reminder_deliveries d WHERE d.kind = 'opened_due' AND d.entity_id = b.id AND d.due_date = b.opened_drink_by)`,
    )
    .all(userId, today) as Array<{
    id: string;
    due_date: string;
    wine_name: string;
    year: number;
    open_reason: string | null;
  }>;
  return [
    ...drinkBefore.map((row) => ({
      kind: 'drink_before' as const,
      entityId: row.id,
      dueDate: row.due_date,
      wineName: row.wine_name,
      year: row.year,
      detail: `Выпить до ${row.due_date} (через 14 дней)`,
    })),
    ...openedDue.map((row) => ({
      kind: 'opened_due' as const,
      entityId: row.id,
      dueDate: row.due_date,
      wineName: row.wine_name,
      year: row.year,
      detail: `Открытая бутылка, допить до ${row.due_date}${row.open_reason ? ` — ${row.open_reason}` : ''}`,
    })),
  ];
}

export async function runReminders(db: Db, mailer: Mailer, now = new Date()): Promise<ReminderSummary> {
  const summary: ReminderSummary = { usersChecked: 0, emailsSent: 0, items: 0, skippedNoSmtp: !mailer.configured };
  if (!mailer.configured) return summary;
  const users = db
    .prepare('SELECT id FROM users WHERE is_active = 1 AND reminders_enabled = 1 AND notify_email IS NOT NULL')
    .all() as Array<{ id: string }>;
  for (const userRef of users) {
    summary.usersChecked += 1;
    const user = getUserRow(db, userRef.id);
    if (!user.notify_email) continue;
    const items = await collectReminderItems(db, user.id, user.timezone || 'UTC', now);
    if (items.length === 0) continue;
    const lines = items.map(
      (item) => `<li><strong>${escapeHtml(item.wineName)}</strong> ${item.year} — ${escapeHtml(item.detail)}</li>`,
    );
    const html = `<p>Напоминание StassieWine:</p><ul>${lines.join('')}</ul>`;
    const text = items.map((item) => `${item.wineName} ${item.year} — ${item.detail}`).join('\n');
    const sent = await mailer.send(user.notify_email, 'StassieWine: напоминание о винах', html, text);
    if (!sent) continue;
    summary.emailsSent += 1;
    summary.items += items.length;
    const insert = db.prepare(
      'INSERT OR IGNORE INTO reminder_deliveries (id, user_id, kind, entity_id, due_date, sent_at) VALUES (?, ?, ?, ?, ?, ?)',
    );
    const sentAt = nowIso();
    db.transaction(() => {
      for (const item of items) insert.run(newId(), user.id, item.kind, item.entityId, item.dueDate, sentAt);
    })();
  }
  return summary;
}
