import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export interface SmtpConfig {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  password: string;
  from: string;
}

export interface AiFallbackConfig {
  baseUrl: string;
  model: string;
  apiKey: string;
}

export interface VapidConfig {
  publicKey: string;
  privateKey: string;
  subject: string;
}

export interface AppEnv {
  nodeEnv: string;
  port: number;
  appOrigin: string;
  dataDir: string;
  databasePath: string;
  uploadDir: string;
  frontendDist: string;
  sessionSecret: string;
  encryptionKey: string;
  adminEmail: string;
  adminPassword: string;
  adminLocale: string;
  adminCurrency: string;
  reminderIntervalMinutes: number;
  smtp: SmtpConfig;
  aiFallback: AiFallbackConfig;
  vapid: VapidConfig;
  cookieSecure: boolean;
}

export function loadDotEnv(cwd = process.cwd()): void {
  const candidates = [path.resolve(cwd, '.env'), path.resolve(cwd, '../../.env'), path.resolve(cwd, '../.env')];
  const seen = new Set<string>();
  for (const file of candidates) {
    if (seen.has(file) || !fs.existsSync(file)) continue;
    seen.add(file);
    const content = fs.readFileSync(file, 'utf8');
    for (const rawLine of content.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) continue;
      const index = line.indexOf('=');
      if (index <= 0) continue;
      const key = line.slice(0, index).trim();
      let value = line.slice(index + 1).trim();
      if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
        value = value.slice(1, -1);
      }
      if (!(key in process.env)) process.env[key] = value;
    }
  }
}

function bool(value: string | undefined, fallback = false): boolean {
  if (value == null || value === '') return fallback;
  return ['1', 'true', 'yes', 'on'].includes(value.toLowerCase());
}

function int(value: string | undefined, fallback: number): number {
  const parsed = Number.parseInt(value ?? '', 10);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export function loadEnv(overrides: Partial<AppEnv> = {}): AppEnv {
  loadDotEnv();
  const cwd = process.cwd();
  const dataDir = path.resolve(cwd, overrides.dataDir ?? process.env.DATA_DIR ?? '.data');
  const appOrigin = (overrides.appOrigin ?? process.env.APP_ORIGIN ?? 'http://localhost:5173').replace(/\/+$/, '');
  const sessionSecret =
    overrides.sessionSecret ?? process.env.SESSION_SECRET ?? 'dev_session_secret_change_me_32_chars_minimum';
  const adminEmail = overrides.adminEmail ?? process.env.ADMIN_EMAIL ?? 'admin@stassiewine.local';
  const autoSecure = appOrigin.startsWith('https://');
  const env: AppEnv = {
    nodeEnv: overrides.nodeEnv ?? process.env.NODE_ENV ?? 'development',
    port: overrides.port ?? int(process.env.PORT, 4000),
    appOrigin,
    dataDir,
    databasePath: overrides.databasePath
      ? path.resolve(cwd, overrides.databasePath)
      : path.resolve(cwd, process.env.DATABASE_PATH ?? path.join(dataDir, 'stassiewine.db')),
    uploadDir: overrides.uploadDir
      ? path.resolve(cwd, overrides.uploadDir)
      : path.resolve(cwd, process.env.UPLOAD_DIR ?? path.join(dataDir, 'uploads')),
    frontendDist: path.resolve(
      cwd,
      overrides.frontendDist ?? process.env.FRONTEND_DIST ?? 'workspaces/app-frontend/dist',
    ),
    sessionSecret,
    encryptionKey:
      overrides.encryptionKey ??
      process.env.APP_ENCRYPTION_KEY ??
      crypto.createHash('sha256').update(sessionSecret).digest('hex'),
    adminEmail,
    adminPassword: overrides.adminPassword ?? process.env.ADMIN_PASSWORD ?? 'stassiewine_admin',
    adminLocale: overrides.adminLocale ?? process.env.ADMIN_LOCALE ?? 'ru',
    adminCurrency: overrides.adminCurrency ?? process.env.ADMIN_CURRENCY ?? 'RUB',
    reminderIntervalMinutes: overrides.reminderIntervalMinutes ?? int(process.env.REMINDER_CHECK_INTERVAL_MINUTES, 60),
    smtp: overrides.smtp ?? {
      host: process.env.SMTP_HOST ?? '',
      port: int(process.env.SMTP_PORT, 587),
      secure: bool(process.env.SMTP_SECURE, false),
      user: process.env.SMTP_USER ?? '',
      password: process.env.SMTP_PASSWORD ?? '',
      from: process.env.MAIL_FROM ?? 'StassieWine <no-reply@stassiewine.local>',
    },
    aiFallback: overrides.aiFallback ?? {
      baseUrl: process.env.AI_BASE_URL ?? '',
      model: process.env.AI_MODEL ?? '',
      apiKey: process.env.AI_API_KEY ?? '',
    },
    vapid: overrides.vapid ?? {
      publicKey: process.env.VAPID_PUBLIC_KEY ?? '',
      privateKey: process.env.VAPID_PRIVATE_KEY ?? '',
      subject: process.env.VAPID_SUBJECT ?? `mailto:${adminEmail}`,
    },
    cookieSecure: overrides.cookieSecure ?? autoSecure,
  };
  return env;
}
