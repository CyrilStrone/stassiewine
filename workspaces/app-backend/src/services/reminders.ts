import { type Db, newId, nowIso } from '../db';
import type { Mailer } from '../mailer';
import { addDays, dateInTimeZone } from './common';
import type { PushPayload, PushService } from './push';
import { getUserRow } from './users';

export interface ReminderSummary {
  usersChecked: number;
  emailsSent: number;
  pushesSent: number;
  items: number;
  skippedNoSmtp: boolean;
}

export interface ReminderItem {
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

function isEnglish(locale: string): boolean {
  return locale.toLowerCase().startsWith('en');
}

export async function collectReminderItems(
  db: Db,
  userId: string,
  timezone: string,
  now: Date,
  locale = 'ru',
): Promise<ReminderItem[]> {
  const today = dateInTimeZone(now, timezone);
  const twoWeeks = addDays(today, 14);
  const english = isEnglish(locale);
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
      detail: english ? `Drink by ${row.due_date} (in 14 days)` : `Выпить до ${row.due_date} (через 14 дней)`,
    })),
    ...openedDue.map((row) => ({
      kind: 'opened_due' as const,
      entityId: row.id,
      dueDate: row.due_date,
      wineName: row.wine_name,
      year: row.year,
      detail: english
        ? `Opened bottle — drink by ${row.due_date}${row.open_reason ? ` — ${row.open_reason}` : ''}`
        : `Открытая бутылка — выпить до ${row.due_date}${row.open_reason ? ` — ${row.open_reason}` : ''}`,
    })),
  ];
}

export function buildReminderPushPayload(items: ReminderItem[], locale = 'ru'): PushPayload {
  const english = isEnglish(locale);
  const maxLines = 4;
  const lines = items.slice(0, maxLines).map((item) => `${item.wineName} ${item.year} — ${item.detail}`);
  if (items.length > maxLines) {
    const rest = items.length - maxLines;
    lines.push(english ? `…and ${rest} more` : `…и ещё ${rest}`);
  }
  let body = lines.join('\n');
  if (body.length > 700) body = `${body.slice(0, 697)}…`;
  return {
    title: english ? 'StassieWine: wine reminder' : 'StassieWine: напоминание о винах',
    body,
    url: '/',
    tag: 'stassiewine-reminder',
  };
}

export async function runReminders(
  db: Db,
  mailer: Mailer,
  now = new Date(),
  push?: PushService,
): Promise<ReminderSummary> {
  const summary: ReminderSummary = {
    usersChecked: 0,
    emailsSent: 0,
    pushesSent: 0,
    items: 0,
    skippedNoSmtp: !mailer.configured,
  };
  const users = db.prepare('SELECT id FROM users WHERE is_active = 1 AND reminders_enabled = 1').all() as Array<{
    id: string;
  }>;
  for (const userRef of users) {
    const user = getUserRow(db, userRef.id);
    const hasEmail = mailer.configured && Boolean(user.notify_email);
    const hasPush = Boolean(push && push.countSubscriptions(user.id) > 0);
    if (!hasEmail && !hasPush) continue;
    summary.usersChecked += 1;
    const english = isEnglish(user.locale);
    const items = await collectReminderItems(db, user.id, user.timezone || 'UTC', now, user.locale);
    if (items.length === 0) continue;
    let delivered = false;

    if (push && hasPush) {
      const pushResult = await push.sendToUser(user.id, buildReminderPushPayload(items, user.locale));
      summary.pushesSent += pushResult.sent;
      if (pushResult.sent > 0) delivered = true;
    }

    if (hasEmail && user.notify_email) {
      const lines = items.map(
        (item) => `<li><strong>${escapeHtml(item.wineName)}</strong> ${item.year} — ${escapeHtml(item.detail)}</li>`,
      );
      const html = `<p>${english ? 'StassieWine reminder:' : 'Напоминание StassieWine:'}</p><ul>${lines.join('')}</ul>`;
      const text = items.map((item) => `${item.wineName} ${item.year} — ${item.detail}`).join('\n');
      const sent = await mailer.send(
        user.notify_email,
        english ? 'StassieWine: wine reminder' : 'StassieWine: напоминание о винах',
        html,
        text,
      );
      if (sent) {
        summary.emailsSent += 1;
        delivered = true;
      }
    }

    if (!delivered) continue;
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
