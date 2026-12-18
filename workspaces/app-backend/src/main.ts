import { buildApp } from './app';
import { openDatabase } from './db';
import { loadEnv } from './env';
import { createMailer } from './mailer';
import { createPushService } from './services/push';
import { runReminders } from './services/reminders';
import { bootstrapAdmin } from './services/users';

async function main() {
  const env = loadEnv();
  const db = openDatabase(env.databasePath);
  const created = bootstrapAdmin(db, {
    email: env.adminEmail,
    password: env.adminPassword,
    locale: env.adminLocale,
    currency: env.adminCurrency,
  });
  if (created) {
    console.log(`[stassiewine] Bootstrap administrator created: ${created.login_email}`);
  }
  const mailer = createMailer(env);
  const push = createPushService(db, env);
  const app = await buildApp({ env, db, mailer, push });
  await app.listen({ port: env.port, host: '0.0.0.0' });
  app.log.info(`StassieWine API listening on port ${env.port}`);

  const reminderTick = async () => {
    try {
      const summary = await runReminders(db, mailer, new Date(), push);
      if (summary.emailsSent > 0 || summary.pushesSent > 0) app.log.info({ summary }, 'Reminders sent');
    } catch (error) {
      app.log.error(error, 'Reminder run failed');
    }
  };
  void reminderTick();
  const intervalMs = Math.max(env.reminderIntervalMinutes, 1) * 60 * 1000;
  const timer = setInterval(() => void reminderTick(), intervalMs);
  timer.unref?.();

  const shutdown = async () => {
    clearInterval(timer);
    await app.close();
    db.close();
    process.exit(0);
  };
  process.on('SIGINT', () => void shutdown());
  process.on('SIGTERM', () => void shutdown());
}

main().catch((error) => {
  console.error('[stassiewine] Fatal startup error', error);
  process.exit(1);
});
