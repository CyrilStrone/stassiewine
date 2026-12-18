import { DEFAULT_VOLUME_DICTIONARY, type SettingsInput } from '@stassiewine/contracts';
import { hashPassword, verifyPassword } from '../auth/password';
import { type Db, newId, nowIso } from '../db';
import { badRequest, conflict, notFound } from '../errors';
import { asBool } from './common';

export interface UserRow {
  id: string;
  login_email: string;
  password_hash: string;
  role: 'admin' | 'user';
  is_active: number;
  locale: string;
  currency: string;
  grid_columns: number | null;
  compact_list: number;
  theme: string;
  primary_color: string;
  reminders_enabled: number;
  notify_email: string | null;
  timezone: string;
  created_at: string;
  updated_at: string;
}

export function publicUser(row: UserRow) {
  return {
    id: row.id,
    email: row.login_email,
    role: row.role,
    isActive: asBool(row.is_active),
    locale: row.locale,
    currency: row.currency,
    gridColumns: row.grid_columns,
    compactList: asBool(row.compact_list),
    theme: row.theme,
    primaryColor: row.primary_color,
    remindersEnabled: asBool(row.reminders_enabled),
    notifyEmail: row.notify_email,
    timezone: row.timezone,
    createdAt: row.created_at,
  };
}

export type PublicUser = ReturnType<typeof publicUser>;

export function seedVolumeDictionary(db: Db, userId: string): void {
  const now = nowIso();
  const insert = db.prepare(
    `INSERT OR IGNORE INTO dictionaries (id, user_id, kind, name, name_norm, volume_ml, created_at, updated_at)
     VALUES (?, ?, 'volume', ?, ?, ?, ?, ?)`,
  );
  for (const item of DEFAULT_VOLUME_DICTIONARY) {
    insert.run(newId(), userId, item.name, item.name.toLowerCase(), item.volumeMl, now, now);
  }
}

export function createUserRecord(
  db: Db,
  input: {
    email: string;
    password: string;
    role?: 'admin' | 'user';
    locale?: string;
    currency?: string;
  },
): UserRow {
  const email = input.email.trim().toLowerCase();
  const existing = db.prepare('SELECT id FROM users WHERE login_email = ?').get(email);
  if (existing) throw conflict('EMAIL_TAKEN', 'A user with this email already exists');
  const id = newId();
  const now = nowIso();
  db.transaction(() => {
    db.prepare(
      `INSERT INTO users (id, login_email, password_hash, role, locale, currency, notify_email, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      email,
      hashPassword(input.password),
      input.role ?? 'user',
      input.locale ?? 'ru',
      input.currency ?? 'RUB',
      email,
      now,
      now,
    );
    seedVolumeDictionary(db, id);
  })();
  return db.prepare('SELECT * FROM users WHERE id = ?').get(id) as UserRow;
}

export function bootstrapAdmin(
  db: Db,
  input: { email: string; password: string; locale: string; currency: string },
): UserRow | null {
  const count = (db.prepare('SELECT COUNT(*) AS count FROM users').get() as { count: number }).count;
  if (count > 0) return null;
  if (!input.email || !input.password) {
    throw new Error('ADMIN_EMAIL and ADMIN_PASSWORD are required to bootstrap the first administrator');
  }
  return createUserRecord(db, {
    email: input.email,
    password: input.password,
    role: 'admin',
    locale: input.locale,
    currency: input.currency,
  });
}

export function getUserRow(db: Db, userId: string): UserRow {
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as UserRow | undefined;
  if (!row) throw notFound('User not found');
  return row;
}

export function updateSettings(db: Db, userId: string, input: SettingsInput): PublicUser {
  getUserRow(db, userId);
  db.prepare(
    `UPDATE users SET locale = ?, currency = ?, grid_columns = ?, compact_list = ?, theme = ?, primary_color = ?,
       reminders_enabled = ?, notify_email = ?, timezone = ?, updated_at = ? WHERE id = ?`,
  ).run(
    input.locale,
    input.currency,
    input.gridColumns,
    input.compactList ? 1 : 0,
    input.theme,
    input.primaryColor,
    input.remindersEnabled ? 1 : 0,
    input.notifyEmail,
    input.timezone,
    nowIso(),
    userId,
  );
  return publicUser(getUserRow(db, userId));
}

export function changePassword(db: Db, userId: string, currentPassword: string, newPassword: string): void {
  const user = getUserRow(db, userId);
  if (!verifyPassword(currentPassword, user.password_hash)) {
    throw badRequest('Current password is incorrect');
  }
  db.prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?').run(
    hashPassword(newPassword),
    nowIso(),
    userId,
  );
  db.prepare('DELETE FROM sessions WHERE user_id = ?').run(userId);
}

export function listUsers(db: Db) {
  return (db.prepare('SELECT * FROM users ORDER BY created_at DESC').all() as UserRow[]).map(publicUser);
}

export function adminCreateUser(
  db: Db,
  input: { email: string; password: string; role: 'admin' | 'user'; locale: string; currency: string },
) {
  return publicUser(createUserRecord(db, input));
}

export function adminUpdateUser(
  db: Db,
  actingAdminId: string,
  userId: string,
  input: { isActive?: boolean; role?: 'admin' | 'user'; password?: string },
) {
  const user = getUserRow(db, userId);
  if (userId === actingAdminId && input.isActive === false) {
    throw badRequest('You cannot deactivate your own account');
  }
  if (userId === actingAdminId && input.role === 'user') {
    throw badRequest('You cannot remove your own administrator role');
  }
  const now = nowIso();
  if (input.isActive !== undefined) {
    db.prepare('UPDATE users SET is_active = ?, updated_at = ? WHERE id = ?').run(input.isActive ? 1 : 0, now, userId);
    if (!input.isActive) db.prepare('DELETE FROM sessions WHERE user_id = ?').run(userId);
  }
  if (input.role !== undefined) {
    db.prepare('UPDATE users SET role = ?, updated_at = ? WHERE id = ?').run(input.role, now, userId);
  }
  if (input.password !== undefined) {
    db.prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?').run(
      hashPassword(input.password),
      now,
      user.id,
    );
    db.prepare('DELETE FROM sessions WHERE user_id = ?').run(userId);
  }
  return publicUser(getUserRow(db, userId));
}
