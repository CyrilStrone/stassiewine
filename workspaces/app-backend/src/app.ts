import fs from 'node:fs';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import cookie from '@fastify/cookie';
import multipart from '@fastify/multipart';
import rateLimit from '@fastify/rate-limit';
import fastifyStatic from '@fastify/static';
import {
  adminUserCreateSchema,
  adminUserUpdateSchema,
  aiModelsRequestSchema,
  aiSettingsSchema,
  bottleInputSchema,
  bottleLocationSchema,
  bottleUpdateSchema,
  bulkBottlesSchema,
  changePasswordSchema,
  consumeBottleSchema,
  dictionaryInputSchema,
  loginSchema,
  noteSchema,
  openBottleSchema,
  photoKindSchema,
  pushSubscriptionSchema,
  pushUnsubscribeSchema,
  settingsSchema,
  shelfInputSchema,
  vintageAiNotesSchema,
  vintageInputSchema,
  wineInputSchema,
} from '@stassiewine/contracts';
import Fastify, { type FastifyInstance, type FastifyReply, type FastifyRequest } from 'fastify';
import { ZodError, type z } from 'zod';
import { type Db, openDatabase } from './db';
import { type AppEnv, loadEnv } from './env';
import { AppError, badRequest, forbidden, notFound, unauthorized } from './errors';
import { createMailer, type Mailer } from './mailer';
import {
  acceptFoodSuggestion,
  autofillWine,
  deleteFoodSuggestion,
  generateTastingNotes,
  getAiSettingsView,
  listAiModels,
  suggestFoodPairings,
  updateAiSettings,
} from './services/ai';
import { getSessionUser, login, logout, SESSION_COOKIE, SESSION_TTL_MS } from './services/auth';
import {
  addBottle,
  bulkAddBottles,
  cancelOpenBottle,
  consumeBottle,
  deleteBottle,
  listUnplacedBottles,
  moveBottle,
  openBottle,
  updateBottle,
} from './services/bottles';
import { getDashboard, getMapData } from './services/dashboard';
import { createDictionary, deleteDictionary, listDictionaries, updateDictionary } from './services/dictionaries';
import { listHistory } from './services/history';
import { deletePhoto, getPhotoRow, photoFilePath, savePhoto } from './services/photos';
import { buildTestPushPayload, createPushService, type PushService } from './services/push';
import { runReminders } from './services/reminders';
import { createShelf, deleteShelf, getShelfDetail, listShelves, updateShelf } from './services/shelves';
import {
  adminCreateUser,
  adminUpdateUser,
  changePassword,
  listUsers,
  publicUser,
  type UserRow,
  updateSettings,
} from './services/users';
import {
  createVintage,
  createWine,
  deleteVintage,
  deleteWine,
  getBarcodeMatches,
  getWineDetail,
  listWines,
  parseFilters,
  updateVintage,
  updateVintageAiNotes,
  updateWine,
} from './services/wines';

declare module 'fastify' {
  interface FastifyRequest {
    user: UserRow | null;
  }
  interface FastifyInstance {
    db: Db;
    env: AppEnv;
    mailer: Mailer;
    push: PushService;
  }
}

export interface BuildAppOptions {
  env?: AppEnv;
  db?: Db;
  mailer?: Mailer;
  push?: PushService;
}

function requireAuth(request: FastifyRequest): UserRow {
  if (!request.user) throw unauthorized();
  return request.user;
}

function requireAdmin(request: FastifyRequest): UserRow {
  const user = requireAuth(request);
  if (user.role !== 'admin') throw forbidden('Administrator access required');
  return user;
}

function parseBody<T>(schema: z.ZodType<T>, body: unknown): T {
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Invalid request body', parsed.error.issues);
  }
  return parsed.data;
}

function queryObject(request: FastifyRequest): Record<string, unknown> {
  return (request.query ?? {}) as Record<string, unknown>;
}

export async function buildApp(options: BuildAppOptions = {}): Promise<FastifyInstance> {
  const env = options.env ?? loadEnv();
  const db = options.db ?? openDatabase(env.databasePath);
  const mailer = options.mailer ?? createMailer(env);
  const push = options.push ?? createPushService(db, env);
  const app = Fastify({
    logger: env.nodeEnv === 'test' ? false : { level: env.nodeEnv === 'production' ? 'info' : 'debug' },
    bodyLimit: 30 * 1024 * 1024,
  });

  app.decorate('db', db);
  app.decorate('env', env);
  app.decorate('mailer', mailer);
  app.decorate('push', push);
  app.decorateRequest('user', null);

  await app.register(cookie);
  await app.register(multipart, { limits: { fileSize: 25 * 1024 * 1024, files: 4 } });
  await app.register(rateLimit, { global: false });

  app.addHook('preHandler', async (request) => {
    const token = request.cookies[SESSION_COOKIE];
    request.user = getSessionUser(db, token);
  });

  app.addHook('onRequest', async (request, reply) => {
    const method = request.method.toUpperCase();
    if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return;
    const origin = request.headers.origin;
    if (!origin) return;
    const normalized = origin.replace(/\/+$/, '');
    if (normalized !== env.appOrigin) {
      return reply.code(403).send({ error: { code: 'ORIGIN_MISMATCH', message: 'Origin is not allowed' } });
    }
  });

  app.setErrorHandler((error, request, reply) => {
    if (error instanceof ZodError) {
      return reply
        .code(400)
        .send({ error: { code: 'VALIDATION_ERROR', message: 'Validation failed', details: error.issues } });
    }
    if (error instanceof AppError) {
      return reply
        .code(error.statusCode)
        .send({ error: { code: error.code, message: error.message, details: error.details } });
    }
    const maybeFastify = error as { statusCode?: number; code?: string; message?: string };
    if (maybeFastify.statusCode && maybeFastify.statusCode < 500) {
      return reply
        .code(maybeFastify.statusCode)
        .send({ error: { code: maybeFastify.code ?? 'BAD_REQUEST', message: maybeFastify.message ?? 'Bad request' } });
    }
    request.log.error(error);
    return reply.code(500).send({ error: { code: 'INTERNAL_ERROR', message: 'Internal server error' } });
  });

  // --- Health ---
  app.get('/api/health', async () => ({ ok: true, time: new Date().toISOString() }));

  // --- Auth ---
  app.post(
    '/api/auth/login',
    { config: { rateLimit: { max: 20, timeWindow: '1 minute' } } },
    async (request, reply) => {
      const input = parseBody(loginSchema, request.body);
      const result = login(db, input.email, input.password);
      reply.setCookie(SESSION_COOKIE, result.token, {
        path: '/',
        httpOnly: true,
        sameSite: 'lax',
        secure: env.cookieSecure,
        maxAge: Math.floor(SESSION_TTL_MS / 1000),
      });
      return { user: result.user };
    },
  );

  app.post('/api/auth/logout', async (request, reply) => {
    logout(db, request.cookies[SESSION_COOKIE]);
    reply.clearCookie(SESSION_COOKIE, { path: '/' });
    return { ok: true };
  });

  app.get('/api/auth/me', async (request) => {
    const user = requireAuth(request);
    return { user: publicUser(user) };
  });

  app.post('/api/auth/password', async (request, reply) => {
    const user = requireAuth(request);
    const input = parseBody(changePasswordSchema, request.body);
    changePassword(db, user.id, input.currentPassword, input.newPassword);
    reply.clearCookie(SESSION_COOKIE, { path: '/' });
    return { ok: true };
  });

  // --- Settings ---
  app.put('/api/settings', async (request) => {
    const user = requireAuth(request);
    const input = parseBody(settingsSchema, request.body);
    return { user: updateSettings(db, user.id, input) };
  });

  // --- Push notifications ---
  app.get('/api/push/status', async (request) => {
    const user = requireAuth(request);
    return {
      publicKey: push.getPublicKey(),
      subscriptions: push.countSubscriptions(user.id),
      emailConfigured: mailer.configured,
    };
  });

  app.post('/api/push/subscriptions', async (request) => {
    const user = requireAuth(request);
    const input = parseBody(pushSubscriptionSchema, request.body);
    const subscriptions = push.saveSubscription(user.id, input, request.headers['user-agent'] ?? null);
    return { ok: true, subscriptions };
  });

  app.delete('/api/push/subscriptions', async (request) => {
    const user = requireAuth(request);
    const input = parseBody(pushUnsubscribeSchema, request.body ?? {});
    const subscriptions = push.deleteSubscriptions(user.id, input.endpoint);
    return { ok: true, subscriptions };
  });

  app.post('/api/push/test', async (request) => {
    const user = requireAuth(request);
    if (push.countSubscriptions(user.id) === 0) {
      throw badRequest('Push notifications are not enabled on any device');
    }
    const result = await push.sendToUser(user.id, buildTestPushPayload(user.locale));
    return { result };
  });

  // --- Admin ---
  app.get('/api/admin/users', async (request) => {
    requireAdmin(request);
    return { users: listUsers(db) };
  });

  app.post('/api/admin/users', async (request) => {
    requireAdmin(request);
    const input = parseBody(adminUserCreateSchema, request.body);
    return { user: adminCreateUser(db, input) };
  });

  app.patch('/api/admin/users/:id', async (request) => {
    const admin = requireAdmin(request);
    const { id } = request.params as { id: string };
    const input = parseBody(adminUserUpdateSchema, request.body);
    return { user: adminUpdateUser(db, admin.id, id, input) };
  });

  app.post('/api/admin/reminders/run', async (request) => {
    requireAdmin(request);
    return { summary: await runReminders(db, mailer, new Date(), push) };
  });

  // --- Dictionaries ---
  app.get('/api/dictionaries', async (request) => {
    const user = requireAuth(request);
    return { items: listDictionaries(db, user.id) };
  });

  app.post('/api/dictionaries', async (request) => {
    const user = requireAuth(request);
    const input = parseBody(dictionaryInputSchema, request.body);
    return { item: createDictionary(db, user.id, input) };
  });

  app.patch('/api/dictionaries/:id', async (request) => {
    const user = requireAuth(request);
    const { id } = request.params as { id: string };
    const input = parseBody(dictionaryInputSchema, request.body);
    return { item: updateDictionary(db, user.id, id, input) };
  });

  app.delete('/api/dictionaries/:id', async (request) => {
    const user = requireAuth(request);
    const { id } = request.params as { id: string };
    deleteDictionary(db, user.id, id);
    return { ok: true };
  });

  // --- Wines ---
  app.get('/api/wines', async (request) => {
    const user = requireAuth(request);
    return { items: listWines(db, user.id, parseFilters(queryObject(request))) };
  });

  app.post('/api/wines', async (request) => {
    const user = requireAuth(request);
    const input = parseBody(wineInputSchema, request.body);
    return { wine: createWine(db, user.id, input) };
  });

  app.get('/api/wines/:id', async (request) => {
    const user = requireAuth(request);
    const { id } = request.params as { id: string };
    return { wine: getWineDetail(db, user.id, id) };
  });

  app.put('/api/wines/:id', async (request) => {
    const user = requireAuth(request);
    const { id } = request.params as { id: string };
    const input = parseBody(wineInputSchema, request.body);
    return { wine: updateWine(db, user.id, id, input) };
  });

  app.delete('/api/wines/:id', async (request) => {
    const user = requireAuth(request);
    const { id } = request.params as { id: string };
    deleteWine(db, user.id, id);
    return { ok: true };
  });

  app.post('/api/wines/:id/vintages', async (request) => {
    const user = requireAuth(request);
    const { id } = request.params as { id: string };
    const input = parseBody(vintageInputSchema, request.body);
    return { wine: createVintage(db, user.id, id, input) };
  });

  app.put('/api/vintages/:id', async (request) => {
    const user = requireAuth(request);
    const { id } = request.params as { id: string };
    const input = parseBody(vintageInputSchema, request.body);
    return { wine: updateVintage(db, user.id, id, input) };
  });

  app.delete('/api/vintages/:id', async (request) => {
    const user = requireAuth(request);
    const { id } = request.params as { id: string };
    return { wine: deleteVintage(db, user.id, id) };
  });

  app.patch('/api/vintages/:id/ai-notes', async (request) => {
    const user = requireAuth(request);
    const { id } = request.params as { id: string };
    const input = parseBody(vintageAiNotesSchema, request.body);
    return { result: updateVintageAiNotes(db, user.id, id, input.aiTastingNotes) };
  });

  // --- Photos ---
  app.post('/api/wines/:id/photos', async (request) => {
    const user = requireAuth(request);
    const { id } = request.params as { id: string };
    const query = queryObject(request);
    const kindResult = photoKindSchema.safeParse(query.kind ?? 'face');
    const kind = kindResult.success ? kindResult.data : 'face';
    const file = await request.file();
    if (!file) throw badRequest('Image file is required');
    const buffer = await file.toBuffer();
    return {
      photo: await savePhoto(db, env, user.id, buffer, { wineId: id }, kind),
    };
  });

  app.post('/api/vintages/:id/photos', async (request) => {
    const user = requireAuth(request);
    const { id } = request.params as { id: string };
    const file = await request.file();
    if (!file) throw badRequest('Image file is required');
    const buffer = await file.toBuffer();
    return {
      photo: await savePhoto(db, env, user.id, buffer, { vintageId: id }, 'vintage'),
    };
  });

  app.get('/api/photos/:id/file', async (request, reply) => {
    const user = requireAuth(request);
    const { id } = request.params as { id: string };
    const thumb = queryObject(request).thumb === '1' || queryObject(request).thumb === 'true';
    const row = getPhotoRow(db, user.id, id);
    const filePath = photoFilePath(env, user.id, row, thumb);
    if (!fs.existsSync(filePath)) throw notFound('Photo file not found');
    reply.header('cache-control', 'private, max-age=3600');
    reply.type('image/webp');
    return reply.send(fs.createReadStream(filePath));
  });

  app.delete('/api/photos/:id', async (request) => {
    const user = requireAuth(request);
    const { id } = request.params as { id: string };
    deletePhoto(db, env, user.id, id);
    return { ok: true };
  });

  // --- Bottles ---
  app.get('/api/bottles/unplaced', async (request) => {
    const user = requireAuth(request);
    const query = queryObject(request);
    const shelfId = typeof query.shelfId === 'string' && query.shelfId ? query.shelfId : null;
    return { items: listUnplacedBottles(db, user.id, shelfId) };
  });

  app.post('/api/bottles', async (request) => {
    const user = requireAuth(request);
    const input = parseBody(bottleInputSchema, request.body);
    return { bottle: addBottle(db, user.id, input) };
  });

  app.post('/api/bottles/bulk', async (request) => {
    const user = requireAuth(request);
    const input = parseBody(bulkBottlesSchema, request.body);
    return { result: bulkAddBottles(db, user.id, input) };
  });

  app.patch('/api/bottles/:id', async (request) => {
    const user = requireAuth(request);
    const { id } = request.params as { id: string };
    const input = parseBody(bottleUpdateSchema, request.body);
    return { bottle: updateBottle(db, user.id, id, input) };
  });

  app.patch('/api/bottles/:id/location', async (request) => {
    const user = requireAuth(request);
    const { id } = request.params as { id: string };
    const input = parseBody(bottleLocationSchema, request.body);
    return { bottle: moveBottle(db, user.id, id, input) };
  });

  app.post('/api/bottles/:id/open', async (request) => {
    const user = requireAuth(request);
    const { id } = request.params as { id: string };
    const input = parseBody(openBottleSchema, request.body ?? {});
    return { bottle: openBottle(db, user.id, id, input) };
  });

  app.post('/api/bottles/:id/consume', async (request) => {
    const user = requireAuth(request);
    const { id } = request.params as { id: string };
    const input = parseBody(consumeBottleSchema, request.body ?? {});
    return { bottle: consumeBottle(db, user.id, id, input.note, input.consumedOn ?? null) };
  });

  app.post('/api/bottles/:id/cancel-open', async (request) => {
    const user = requireAuth(request);
    const { id } = request.params as { id: string };
    return { bottle: cancelOpenBottle(db, user.id, id) };
  });

  app.delete('/api/bottles/:id', async (request) => {
    const user = requireAuth(request);
    const { id } = request.params as { id: string };
    const input = parseBody(noteSchema, request.body ?? {});
    return { result: deleteBottle(db, user.id, id, input.note) };
  });

  app.get('/api/barcodes/:code', async (request) => {
    const user = requireAuth(request);
    const { code } = request.params as { code: string };
    return { matches: getBarcodeMatches(db, user.id, code) };
  });

  // --- Shelves ---
  app.get('/api/shelves', async (request) => {
    const user = requireAuth(request);
    return { items: listShelves(db, user.id) };
  });

  app.post('/api/shelves', async (request) => {
    const user = requireAuth(request);
    const input = parseBody(shelfInputSchema, request.body);
    return { shelf: createShelf(db, user.id, input) };
  });

  app.get('/api/shelves/:id', async (request) => {
    const user = requireAuth(request);
    const { id } = request.params as { id: string };
    return { shelf: getShelfDetail(db, user.id, id) };
  });

  app.put('/api/shelves/:id', async (request) => {
    const user = requireAuth(request);
    const { id } = request.params as { id: string };
    const input = parseBody(shelfInputSchema, request.body);
    return { shelf: updateShelf(db, user.id, id, input) };
  });

  app.delete('/api/shelves/:id', async (request) => {
    const user = requireAuth(request);
    const { id } = request.params as { id: string };
    deleteShelf(db, user.id, id);
    return { ok: true };
  });

  // --- History / dashboard / map ---
  app.get('/api/history', async (request) => {
    const user = requireAuth(request);
    const query = queryObject(request);
    return listHistory(db, user.id, {
      type: typeof query.type === 'string' && query.type ? query.type : undefined,
      shelfId: typeof query.shelfId === 'string' && query.shelfId ? query.shelfId : undefined,
      limit: query.limit ? Number(query.limit) : 100,
      offset: query.offset ? Number(query.offset) : 0,
    });
  });

  app.get('/api/dashboard', async (request) => {
    const user = requireAuth(request);
    return { dashboard: getDashboard(db, user.id, user.timezone || 'UTC') };
  });

  app.get('/api/map-data', async (request) => {
    const user = requireAuth(request);
    return { countries: getMapData(db, user.id) };
  });

  // --- AI ---
  app.get('/api/ai/settings', async (request) => {
    const user = requireAuth(request);
    return { settings: getAiSettingsView(db, env, user.id) };
  });

  app.put('/api/ai/settings', async (request) => {
    const user = requireAuth(request);
    const input = parseBody(aiSettingsSchema, request.body);
    return { settings: updateAiSettings(db, env, user.id, input) };
  });

  app.post('/api/ai/models', async (request) => {
    const user = requireAuth(request);
    const input = parseBody(aiModelsRequestSchema, request.body);
    return listAiModels(db, env, user.id, input);
  });

  app.post('/api/ai/autofill', async (request) => {
    const user = requireAuth(request);
    const files: Array<{ buffer: Buffer; mime: string }> = [];
    let query = '';
    for await (const part of request.parts()) {
      if (part.type === 'file') {
        files.push({ buffer: await part.toBuffer(), mime: part.mimetype });
      } else if (part.fieldname === 'query' && typeof part.value === 'string') {
        query = part.value;
      }
    }
    return { draft: await autofillWine(db, env, user.id, { query, files }) };
  });

  app.post('/api/ai/recognize', async (request) => {
    const user = requireAuth(request);
    const files: Array<{ buffer: Buffer; mime: string }> = [];
    let query = '';
    for await (const part of request.parts()) {
      if (part.type === 'file') {
        files.push({ buffer: await part.toBuffer(), mime: part.mimetype });
      } else if (part.fieldname === 'query' && typeof part.value === 'string') {
        query = part.value;
      }
    }
    return { draft: await autofillWine(db, env, user.id, { query, files }) };
  });

  app.post('/api/vintages/:id/ai/tasting-notes', async (request) => {
    const user = requireAuth(request);
    const { id } = request.params as { id: string };
    return { result: await generateTastingNotes(db, env, user.id, id) };
  });

  app.post('/api/wines/:id/ai/food-pairings', async (request) => {
    const user = requireAuth(request);
    const { id } = request.params as { id: string };
    return { suggestions: await suggestFoodPairings(db, env, user.id, id) };
  });

  app.delete('/api/food-suggestions/:id', async (request) => {
    const user = requireAuth(request);
    const { id } = request.params as { id: string };
    return { result: deleteFoodSuggestion(db, user.id, id) };
  });

  app.post('/api/food-suggestions/:id/accept', async (request) => {
    const user = requireAuth(request);
    const { id } = request.params as { id: string };
    return { result: acceptFoodSuggestion(db, user.id, id) };
  });

  // --- Static SPA ---
  const hasFrontend = fs.existsSync(env.frontendDist) && fs.existsSync(`${env.frontendDist}/index.html`);
  if (hasFrontend) {
    await app.register(fastifyStatic, {
      root: env.frontendDist,
      prefix: '/',
      index: ['index.html'],
      cacheControl: false,
      setHeaders(res, filePath) {
        const normalized = filePath.replaceAll('\\', '/');
        const base = path.basename(normalized);
        if (
          base === 'index.html' ||
          base === 'manifest.webmanifest' ||
          base === 'sw.js' ||
          base === 'favicon.ico' ||
          normalized.includes('/assets/icons/')
        ) {
          res.setHeader('cache-control', 'no-cache');
        } else if (normalized.includes('/assets/')) {
          res.setHeader('cache-control', 'public, max-age=31536000, immutable');
        } else {
          res.setHeader('cache-control', 'public, max-age=0, must-revalidate');
        }
      },
    });
  }

  app.setNotFoundHandler((request, reply: FastifyReply) => {
    const url = request.url;
    if (url.startsWith('/api/') || url === '/api') {
      return reply.code(404).send({ error: { code: 'NOT_FOUND', message: 'Route not found' } });
    }
    // Missing hashed build assets must be a real 404, not index.html with text/html:
    // otherwise stale tabs fail with a cryptic MIME type error on module scripts.
    if (url.startsWith('/assets/')) {
      reply.header('cache-control', 'no-store');
      return reply.code(404).send({ error: { code: 'NOT_FOUND', message: 'Asset not found' } });
    }
    if (hasFrontend && (request.method === 'GET' || request.method === 'HEAD')) {
      reply.header('cache-control', 'no-cache');
      return reply.type('text/html').sendFile('index.html');
    }
    return reply.code(404).send({ error: { code: 'NOT_FOUND', message: 'Not found' } });
  });

  return app;
}

export async function startServer(app: FastifyInstance, port: number, host = '0.0.0.0'): Promise<string> {
  await app.listen({ port, host });
  const address = app.server.address() as AddressInfo | null;
  return address ? `http://127.0.0.1:${address.port}` : `http://127.0.0.1:${port}`;
}
