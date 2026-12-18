import { randomToken, sha256, verifyPassword } from '../auth/password';
import { type Db, nowIso } from '../db';
import { unauthorized } from '../errors';
import { getUserRow, publicUser, type UserRow } from './users';

export const SESSION_COOKIE = 'sw_session';
export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export function createSession(db: Db, userId: string): { token: string; expiresAt: number } {
  const token = randomToken(32);
  const expiresAt = Date.now() + SESSION_TTL_MS;
  db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(Date.now());
  db.prepare('INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)').run(
    sha256(token),
    userId,
    expiresAt,
    nowIso(),
  );
  return { token, expiresAt };
}

export function getSessionUser(db: Db, token: string | undefined): UserRow | null {
  if (!token) return null;
  const row = db
    .prepare(
      `SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ? AND s.expires_at > ? AND u.is_active = 1`,
    )
    .get(sha256(token), Date.now()) as UserRow | undefined;
  return row ?? null;
}

export function login(db: Db, email: string, password: string) {
  const user = db.prepare('SELECT * FROM users WHERE login_email = ?').get(email.trim().toLowerCase()) as
    | UserRow
    | undefined;
  if (!user?.is_active || !verifyPassword(password, user.password_hash)) {
    throw unauthorized('Invalid email or password');
  }
  const session = createSession(db, user.id);
  return { ...session, user: publicUser(user) };
}

export function logout(db: Db, token: string | undefined): void {
  if (!token) return;
  db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(sha256(token));
}

export function requireUser(db: Db, userId: string): UserRow {
  return getUserRow(db, userId);
}
