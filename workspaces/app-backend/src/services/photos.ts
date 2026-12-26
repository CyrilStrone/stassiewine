import fs from 'node:fs';
import path from 'node:path';
import type { PhotoKind } from '@stassiewine/contracts';
import sharp from 'sharp';
import { type Db, newId, nowIso } from '../db';
import type { AppEnv } from '../env';
import { badRequest, notFound } from '../errors';

export interface PhotoRow {
  id: string;
  user_id: string;
  wine_id: string | null;
  vintage_id: string | null;
  kind: PhotoKind;
  file_name: string;
  thumb_name: string;
  created_at: string;
}

export function photoUrl(photoId: string, thumb = false): string {
  return `/api/photos/${photoId}/file${thumb ? '?thumb=1' : ''}`;
}

export function publicPhoto(row: PhotoRow) {
  return {
    id: row.id,
    wineId: row.wine_id,
    vintageId: row.vintage_id,
    kind: row.kind,
    url: photoUrl(row.id),
    thumbUrl: photoUrl(row.id, true),
    createdAt: row.created_at,
  };
}

const WINE_KINDS: PhotoKind[] = ['face', 'back', 'front_label', 'back_label'];

export async function savePhoto(
  db: Db,
  env: AppEnv,
  userId: string,
  buffer: Buffer,
  target: { wineId?: string | null; vintageId?: string | null },
  kind: PhotoKind,
) {
  if (!buffer.length) throw badRequest('Empty image');
  if (buffer.length > 25 * 1024 * 1024) throw badRequest('Image is too large (max 25 MB)');
  const wineId = target.wineId ?? null;
  const vintageId = target.vintageId ?? null;
  if (!wineId && !vintageId) throw badRequest('Photo target is required');
  let resolvedKind: PhotoKind = kind;
  if (wineId) {
    const wine = db
      .prepare('SELECT id FROM wines WHERE id = ? AND user_id = ? AND deleted_at IS NULL')
      .get(wineId, userId);
    if (!wine) throw notFound('Wine not found');
    if (!WINE_KINDS.includes(kind)) resolvedKind = 'face';
  }
  if (vintageId) {
    const vintage = db
      .prepare(
        `SELECT v.id FROM vintages v JOIN wines w ON w.id = v.wine_id
         WHERE v.id = ? AND v.user_id = ? AND v.deleted_at IS NULL AND w.deleted_at IS NULL`,
      )
      .get(vintageId, userId);
    if (!vintage) throw notFound('Vintage not found');
    resolvedKind = 'vintage';
    if (!wineId) {
      const row = db.prepare('SELECT wine_id FROM vintages WHERE id = ?').get(vintageId) as { wine_id: string };
      target.wineId = row.wine_id;
    }
  }
  const id = newId();
  const dir = path.join(env.uploadDir, 'photos', userId);
  fs.mkdirSync(dir, { recursive: true });
  const fileName = `${id}.webp`;
  const thumbName = `${id}.thumb.webp`;
  let full: Buffer;
  let thumb: Buffer;
  try {
    full = await sharp(buffer)
      .rotate()
      .resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer();
    thumb = await sharp(buffer)
      .rotate()
      .resize({ width: 400, height: 400, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 78 })
      .toBuffer();
  } catch {
    throw badRequest('Unsupported or corrupted image');
  }
  fs.writeFileSync(path.join(dir, fileName), full);
  fs.writeFileSync(path.join(dir, thumbName), thumb);
  db.prepare(
    `INSERT INTO wine_photos (id, user_id, wine_id, vintage_id, kind, file_name, thumb_name, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(id, userId, target.wineId ?? null, vintageId, resolvedKind, fileName, thumbName, nowIso());
  return publicPhoto(db.prepare('SELECT * FROM wine_photos WHERE id = ?').get(id) as PhotoRow);
}

export function getPhotoRow(db: Db, userId: string, photoId: string): PhotoRow {
  const row = db.prepare('SELECT * FROM wine_photos WHERE id = ? AND user_id = ?').get(photoId, userId) as
    | PhotoRow
    | undefined;
  if (!row) throw notFound('Photo not found');
  return row;
}

export function updatePhotoKind(db: Db, userId: string, photoId: string, kind: PhotoKind) {
  const row = getPhotoRow(db, userId, photoId);
  if (row.vintage_id) {
    // У фото винтажа тип всегда «vintage» и не выбирается пользователем.
    if (kind !== 'vintage') throw badRequest('Invalid photo kind');
    return publicPhoto(row);
  }
  if (!row.wine_id || !WINE_KINDS.includes(kind)) throw badRequest('Invalid photo kind');
  db.prepare('UPDATE wine_photos SET kind = ? WHERE id = ? AND user_id = ?').run(kind, photoId, userId);
  return publicPhoto(getPhotoRow(db, userId, photoId));
}

export function photoFilePath(env: AppEnv, userId: string, row: PhotoRow, thumb: boolean): string {
  return path.join(env.uploadDir, 'photos', userId, thumb ? row.thumb_name : row.file_name);
}

export function deletePhoto(db: Db, env: AppEnv, userId: string, photoId: string): void {
  const row = getPhotoRow(db, userId, photoId);
  for (const name of [row.file_name, row.thumb_name]) {
    try {
      fs.rmSync(path.join(env.uploadDir, 'photos', userId, name), { force: true });
    } catch {
      // ignore file cleanup failures; the DB row is the source of truth
    }
  }
  db.prepare('DELETE FROM wine_photos WHERE id = ? AND user_id = ?').run(photoId, userId);
}
