import type { PushSubscriptionInput } from '@stassiewine/contracts';
import * as webpush from 'web-push';
import { type Db, newId, nowIso } from '../db';
import type { AppEnv, VapidConfig } from '../env';

export interface PushPayload {
  title: string;
  body: string;
  url: string;
  tag?: string;
}

export interface PushSendResult {
  sent: number;
  failed: number;
  removed: number;
}

export type PushTransport = (subscription: PushSubscriptionInput, payload: string, vapid: VapidConfig) => Promise<void>;

export interface PushService {
  getPublicKey(): string;
  countSubscriptions(userId: string): number;
  saveSubscription(userId: string, input: PushSubscriptionInput, userAgent?: string | null): number;
  deleteSubscriptions(userId: string, endpoint?: string): number;
  sendToUser(userId: string, payload: PushPayload): Promise<PushSendResult>;
}

interface PushSubscriptionRow {
  id: string;
  user_id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
}

const VAPID_PUBLIC_KEY_SETTING = 'vapid_public_key';
const VAPID_PRIVATE_KEY_SETTING = 'vapid_private_key';

function readSetting(db: Db, key: string): string | null {
  const row = db.prepare('SELECT value FROM app_settings WHERE key = ?').get(key) as { value: string } | undefined;
  return row?.value ?? null;
}

function writeSetting(db: Db, key: string, value: string): void {
  db.prepare(
    `INSERT INTO app_settings (key, value, updated_at) VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
  ).run(key, value, nowIso());
}

/** VAPID-ключи из env или сгенерированные один раз и сохранённые в БД. */
export function resolveVapidConfig(db: Db, env: AppEnv): VapidConfig {
  if (env.vapid.publicKey && env.vapid.privateKey) {
    return { publicKey: env.vapid.publicKey, privateKey: env.vapid.privateKey, subject: env.vapid.subject };
  }
  const storedPublic = readSetting(db, VAPID_PUBLIC_KEY_SETTING);
  const storedPrivate = readSetting(db, VAPID_PRIVATE_KEY_SETTING);
  if (storedPublic && storedPrivate) {
    return { publicKey: storedPublic, privateKey: storedPrivate, subject: env.vapid.subject };
  }
  const generated = webpush.generateVAPIDKeys();
  db.transaction(() => {
    writeSetting(db, VAPID_PUBLIC_KEY_SETTING, generated.publicKey);
    writeSetting(db, VAPID_PRIVATE_KEY_SETTING, generated.privateKey);
  })();
  return { publicKey: generated.publicKey, privateKey: generated.privateKey, subject: env.vapid.subject };
}

const defaultTransport: PushTransport = async (subscription, payload, vapid) => {
  await webpush.sendNotification(subscription, payload, {
    vapidDetails: { subject: vapid.subject, publicKey: vapid.publicKey, privateKey: vapid.privateKey },
    TTL: 3600,
  });
};

function isGoneError(error: unknown): boolean {
  const statusCode = (error as { statusCode?: number } | null)?.statusCode;
  return statusCode === 404 || statusCode === 410;
}

export function createPushService(db: Db, env: AppEnv, transport: PushTransport = defaultTransport): PushService {
  let vapidConfig: VapidConfig | null = null;
  const getVapid = () => {
    vapidConfig ??= resolveVapidConfig(db, env);
    return vapidConfig;
  };

  const countSubscriptions = (userId: string): number => {
    const row = db.prepare('SELECT COUNT(*) AS count FROM push_subscriptions WHERE user_id = ?').get(userId) as {
      count: number;
    };
    return row.count;
  };

  return {
    getPublicKey() {
      return getVapid().publicKey;
    },

    countSubscriptions,

    saveSubscription(userId, input, userAgent = null) {
      const now = nowIso();
      const existing = db.prepare('SELECT id FROM push_subscriptions WHERE endpoint = ?').get(input.endpoint) as
        | { id: string }
        | undefined;
      if (existing) {
        db.prepare(
          `UPDATE push_subscriptions
           SET user_id = ?, p256dh = ?, auth = ?, user_agent = ?, updated_at = ?, last_failure_at = NULL
           WHERE id = ?`,
        ).run(userId, input.keys.p256dh, input.keys.auth, userAgent, now, existing.id);
      } else {
        db.prepare(
          `INSERT INTO push_subscriptions (id, user_id, endpoint, p256dh, auth, user_agent, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        ).run(newId(), userId, input.endpoint, input.keys.p256dh, input.keys.auth, userAgent, now, now);
      }
      return countSubscriptions(userId);
    },

    deleteSubscriptions(userId, endpoint) {
      if (endpoint) {
        db.prepare('DELETE FROM push_subscriptions WHERE user_id = ? AND endpoint = ?').run(userId, endpoint);
      } else {
        db.prepare('DELETE FROM push_subscriptions WHERE user_id = ?').run(userId);
      }
      return countSubscriptions(userId);
    },

    async sendToUser(userId, payload) {
      const result: PushSendResult = { sent: 0, failed: 0, removed: 0 };
      const rows = db
        .prepare('SELECT id, user_id, endpoint, p256dh, auth FROM push_subscriptions WHERE user_id = ?')
        .all(userId) as PushSubscriptionRow[];
      if (rows.length === 0) return result;
      const vapid = getVapid();
      const serialized = JSON.stringify(payload);
      const markSuccess = db.prepare('UPDATE push_subscriptions SET last_success_at = ? WHERE id = ?');
      const markFailure = db.prepare('UPDATE push_subscriptions SET last_failure_at = ? WHERE id = ?');
      const remove = db.prepare('DELETE FROM push_subscriptions WHERE id = ?');

      for (const row of rows) {
        try {
          await transport({ endpoint: row.endpoint, keys: { p256dh: row.p256dh, auth: row.auth } }, serialized, vapid);
          markSuccess.run(nowIso(), row.id);
          result.sent += 1;
        } catch (error) {
          if (isGoneError(error)) {
            remove.run(row.id);
            result.removed += 1;
          } else {
            markFailure.run(nowIso(), row.id);
            result.failed += 1;
          }
        }
      }
      return result;
    },
  };
}

export function buildTestPushPayload(locale: string): PushPayload {
  if (locale === 'en') {
    return {
      title: 'StassieWine',
      body: 'Test notification — push notifications are working 🍷',
      url: '/settings',
      tag: 'stassiewine-test',
    };
  }
  return {
    title: 'StassieWine',
    body: 'Тестовое уведомление — push-уведомления работают 🍷',
    url: '/settings',
    tag: 'stassiewine-test',
  };
}
