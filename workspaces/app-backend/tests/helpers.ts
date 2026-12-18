import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app';
import { type Db, openDatabase } from '../src/db';
import { type AppEnv, loadEnv } from '../src/env';
import type { Mailer } from '../src/mailer';
import { createUserRecord } from '../src/services/users';

export interface TestContext {
  app: FastifyInstance;
  db: Db;
  env: AppEnv;
  adminId: string;
  userId: string;
  adminCookie: string;
  userCookie: string;
  mailer: FakeMailer;
  close: () => Promise<void>;
}

export interface FakeMailer extends Mailer {
  configured: boolean;
  sent: Array<{ to: string; subject: string; html: string; text: string }>;
}

function createFakeMailer(configured = true): FakeMailer {
  const mailer: FakeMailer = {
    configured,
    sent: [],
    async send(to, subject, html, text) {
      if (!mailer.configured) return false;
      mailer.sent.push({ to, subject, html, text });
      return true;
    },
  };
  return mailer;
}

export async function createTestContext(options: { smtpConfigured?: boolean } = {}): Promise<TestContext> {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'stassiewine-test-'));
  const env = loadEnv({
    nodeEnv: 'test',
    port: 0,
    appOrigin: 'http://localhost:5173',
    dataDir: tempDir,
    databasePath: ':memory:',
    uploadDir: path.join(tempDir, 'uploads'),
    frontendDist: path.join(tempDir, 'no-frontend'),
    sessionSecret: 'test-session-secret-please-change',
    encryptionKey: 'test-encryption-key-please-change',
    adminEmail: 'admin@test.local',
    adminPassword: 'adminpassword123',
    adminLocale: 'ru',
    adminCurrency: 'RUB',
    reminderIntervalMinutes: 60,
    smtp: { host: '', port: 587, secure: false, user: '', password: '', from: 'test@test.local' },
    aiFallback: { baseUrl: '', model: '', apiKey: '' },
    vapid: { publicKey: '', privateKey: '', subject: 'mailto:admin@test.local' },
    cookieSecure: false,
  });
  const db = openDatabase(':memory:');
  const admin = createUserRecord(db, {
    email: 'admin@test.local',
    password: 'adminpassword123',
    role: 'admin',
    locale: 'ru',
    currency: 'RUB',
  });
  const user = createUserRecord(db, {
    email: 'user@test.local',
    password: 'userpassword123',
    role: 'user',
    locale: 'ru',
    currency: 'RUB',
  });
  const mailer = createFakeMailer(options.smtpConfigured ?? true);
  const app = await buildApp({ env, db, mailer });

  const loginAs = async (email: string, password: string): Promise<string> => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: { email, password },
    });
    if (response.statusCode !== 200) throw new Error(`Login failed: ${response.body}`);
    const cookie = response.headers['set-cookie'];
    const raw = Array.isArray(cookie) ? cookie[0] : cookie;
    if (!raw) throw new Error('No session cookie');
    return raw.split(';')[0];
  };

  const adminCookie = await loginAs('admin@test.local', 'adminpassword123');
  const userCookie = await loginAs('user@test.local', 'userpassword123');

  return {
    app,
    db,
    env,
    adminId: admin.id,
    userId: user.id,
    adminCookie,
    userCookie,
    mailer,
    close: async () => {
      await app.close();
      db.close();
      fs.rmSync(tempDir, { recursive: true, force: true });
    },
  };
}

export function baseWine(overrides: Record<string, unknown> = {}) {
  return {
    name: 'Test Wine',
    type: 'red' as const,
    sweetness: 'dry' as const,
    volumeMl: 750,
    countryCode: 'FR',
    region: null,
    appellation: null,
    grapes: [],
    foods: [],
    attributes: [],
    sources: [],
    vineyards: [],
    sourceNote: null,
    note: null,
    ...overrides,
  };
}

export function baseVintage(overrides: Record<string, unknown> = {}) {
  return {
    year: 2020,
    abv: 13.5,
    barcode: null,
    price: null,
    drinkUntil: null,
    rating: null,
    comment: null,
    tastingNotes: null,
    ...overrides,
  };
}
