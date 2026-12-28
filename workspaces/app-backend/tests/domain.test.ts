import { addDaysToDateOnly, formatDateOnly } from '@stassiewine/contracts';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AppError } from '../src/errors';
import {
  acceptFoodSuggestion,
  autofillWine,
  getAiSettingsView,
  listAiModels,
  suggestFoodPairings,
  updateAiSettings,
} from '../src/services/ai';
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
} from '../src/services/bottles';
import { addDays, dateInTimeZone } from '../src/services/common';
import { getDashboard } from '../src/services/dashboard';
import { createDictionary, listDictionaries } from '../src/services/dictionaries';
import { listHistory } from '../src/services/history';
import { updatePhotoKind } from '../src/services/photos';
import { createPushService } from '../src/services/push';
import { runReminders } from '../src/services/reminders';
import { createShelf, deleteShelf, getShelfDetail } from '../src/services/shelves';
import {
  createVintage,
  createWine,
  deleteVintage,
  deleteWine,
  getBarcodeMatches,
  getWineDetail,
  listWines,
} from '../src/services/wines';
import { baseVintage, baseWine, createTestContext, type TestContext } from './helpers';

let ctx: TestContext;

beforeEach(async () => {
  ctx = await createTestContext();
});

afterEach(async () => {
  await ctx.close();
});

const shelfInput = (overrides: Record<string, unknown> = {}) => ({
  name: 'Main shelf',
  description: null,
  location: null,
  rows: 2,
  cols: 2,
  rowLabels: [],
  colLabels: [],
  transpose: false,
  ...overrides,
});

describe('wine inventory rules', () => {
  it('counts in-stock bottles including opened ones and tracks lifecycle', () => {
    const wine = createWine(
      ctx.db,
      ctx.userId,
      baseWine({ name: 'Château Test', grapes: ['Merlot'], foods: ['Steak'] }),
    );
    const withVintage = createVintage(ctx.db, ctx.userId, wine.id, baseVintage({ year: 2019, price: 1000 }));
    const vintageId = withVintage.vintages[0].id;
    const shelf = createShelf(ctx.db, ctx.userId, shelfInput());

    const first = addBottle(ctx.db, ctx.userId, {
      vintageId,
      shelfId: shelf.id,
      rowIndex: 0,
      colIndex: 0,
      purchasePrice: null,
      drinkUntil: null,
    });
    addBottle(ctx.db, ctx.userId, {
      vintageId,
      shelfId: shelf.id,
      rowIndex: 0,
      colIndex: 1,
      purchasePrice: 1200,
      drinkUntil: null,
    });
    const bulk = bulkAddBottles(ctx.db, ctx.userId, {
      vintageId,
      count: 3,
      shelfId: shelf.id,
      purchasePrice: null,
      drinkUntil: null,
    });
    // two cells are occupied out of four, so only two bottles fit in the grid
    expect(bulk.created).toBe(2);
    expect(bulk.requested).toBe(3);

    let detail = getWineDetail(ctx.db, ctx.userId, wine.id);
    expect(detail.inStock).toBe(4);
    expect(detail.sealedCount).toBe(4);
    expect(detail.openedCount).toBe(0);
    expect(detail.grapes).toEqual(['Merlot']);
    expect(detail.foods).toEqual(['Steak']);

    const opened = openBottle(ctx.db, ctx.userId, first.id, { reason: 'Dinner', days: 2, openedOn: null });
    expect(opened.status).toBe('opened');
    expect(opened.openReason).toBe('Dinner');
    expect(opened.openedDrinkBy).toBeTruthy();
    detail = getWineDetail(ctx.db, ctx.userId, wine.id);
    expect(detail.inStock).toBe(4);
    expect(detail.openedCount).toBe(1);
    expect(detail.sealedCount).toBe(3);

    const cancelled = cancelOpenBottle(ctx.db, ctx.userId, first.id);
    expect(cancelled.status).toBe('closed');
    expect(cancelled.openReason).toBeNull();
    expect(cancelled.openedDrinkBy).toBeNull();

    openBottle(ctx.db, ctx.userId, first.id, { reason: null, days: 3, openedOn: null });
    const consumed = consumeBottle(ctx.db, ctx.userId, first.id, 'Finished');
    expect(consumed.status).toBe('consumed');
    detail = getWineDetail(ctx.db, ctx.userId, wine.id);
    expect(detail.inStock).toBe(3);
    expect(detail.sealedCount).toBe(3);

    expect(() => deleteBottle(ctx.db, ctx.userId, first.id)).toThrowError(AppError);
    const active = detail.vintages[0].bottles.find((bottle) => bottle.id !== first.id && bottle.status === 'closed')!;
    deleteBottle(ctx.db, ctx.userId, active.id);
    detail = getWineDetail(ctx.db, ctx.userId, wine.id);
    expect(detail.inStock).toBe(2);

    const types = listHistory(ctx.db, ctx.userId, { limit: 100 }).items.map((item) => item.type);
    expect(types).toEqual(
      expect.arrayContaining([
        'bottle_added',
        'bottle_opened',
        'bottle_open_cancelled',
        'bottle_consumed',
        'bottle_deleted',
      ]),
    );
  });

  it('computes vintage average price and wine average rating', () => {
    const wine = createWine(ctx.db, ctx.userId, baseWine({ name: 'Price Wine' }));
    let detail = createVintage(ctx.db, ctx.userId, wine.id, baseVintage({ year: 2020, price: 1000, rating: 8 }));
    const vintageId = detail.vintages[0].id;
    addBottle(ctx.db, ctx.userId, {
      vintageId,
      shelfId: null,
      rowIndex: null,
      colIndex: null,
      purchasePrice: 1500,
      drinkUntil: null,
    });
    addBottle(ctx.db, ctx.userId, {
      vintageId,
      shelfId: null,
      rowIndex: null,
      colIndex: null,
      purchasePrice: null,
      drinkUntil: null,
    });
    const consumed = addBottle(ctx.db, ctx.userId, {
      vintageId,
      shelfId: null,
      rowIndex: null,
      colIndex: null,
      purchasePrice: 500,
      drinkUntil: null,
    });
    consumeBottle(ctx.db, ctx.userId, consumed.id);
    const deleted = addBottle(ctx.db, ctx.userId, {
      vintageId,
      shelfId: null,
      rowIndex: null,
      colIndex: null,
      purchasePrice: 9000,
      drinkUntil: null,
    });
    deleteBottle(ctx.db, ctx.userId, deleted.id);

    detail = getWineDetail(ctx.db, ctx.userId, wine.id);
    // own vintage price + 1500 + fallback 1000 + consumed 500; deleted 9000 is excluded
    expect(detail.vintages[0].avgPrice).toBeCloseTo((1000 + 1500 + 1000 + 500) / 4, 5);
    expect(detail.avgRating).toBe(8);
    expect(detail.avgPrice).toBeCloseTo((1000 + 1500 + 1000 + 500) / 4, 5);

    detail = createVintage(ctx.db, ctx.userId, wine.id, baseVintage({ year: 2021, price: 2000, rating: 6 }));
    expect(detail.avgRating).toBeCloseTo(7, 5);
    // wine avg price is the average of vintage average prices
    const v2021 = detail.vintages.find((vintage) => vintage.year === 2021)!;
    expect(v2021.avgPrice).toBe(2000);
    expect(detail.avgPrice).toBeCloseTo((1000 + 2000) / 2, 5);
  });

  it('enforces unique active cell and rejects moving into an occupied cell', () => {
    const wine = createWine(ctx.db, ctx.userId, baseWine());
    const detail = createVintage(ctx.db, ctx.userId, wine.id, baseVintage());
    const vintageId = detail.vintages[0].id;
    const shelf = createShelf(ctx.db, ctx.userId, shelfInput());
    const first = addBottle(ctx.db, ctx.userId, {
      vintageId,
      shelfId: shelf.id,
      rowIndex: 0,
      colIndex: 0,
      purchasePrice: null,
      drinkUntil: null,
    });
    expect(() =>
      addBottle(ctx.db, ctx.userId, {
        vintageId,
        shelfId: shelf.id,
        rowIndex: 0,
        colIndex: 0,
        purchasePrice: null,
        drinkUntil: null,
      }),
    ).toThrowError(/already occupied/);
    const second = addBottle(ctx.db, ctx.userId, {
      vintageId,
      shelfId: shelf.id,
      rowIndex: 1,
      colIndex: 1,
      purchasePrice: null,
      drinkUntil: null,
    });
    expect(() =>
      moveBottle(ctx.db, ctx.userId, second.id, { shelfId: shelf.id, rowIndex: 0, colIndex: 0 }),
    ).toThrowError(/already occupied/);
    const moved = moveBottle(ctx.db, ctx.userId, second.id, { shelfId: shelf.id, rowIndex: 0, colIndex: 1 });
    expect(moved.rowIndex).toBe(0);
    expect(moved.colIndex).toBe(1);
    expect(moved.cellLabel).toContain('1');
    consumeBottle(ctx.db, ctx.userId, first.id);
    const replacement = addBottle(ctx.db, ctx.userId, {
      vintageId,
      shelfId: shelf.id,
      rowIndex: 0,
      colIndex: 0,
      purchasePrice: null,
      drinkUntil: null,
    });
    expect(replacement.status).toBe('closed');
    expect(getShelfDetail(ctx.db, ctx.userId, shelf.id).bottles).toHaveLength(2);
  });

  it('consumes a bottle with a custom past date and rejects a future date', () => {
    const wine = createWine(ctx.db, ctx.userId, baseWine({ name: 'Consume Date Wine' }));
    const detail = createVintage(ctx.db, ctx.userId, wine.id, baseVintage());
    const bottle = addBottle(ctx.db, ctx.userId, {
      vintageId: detail.vintages[0].id,
      shelfId: null,
      rowIndex: null,
      colIndex: null,
      purchasePrice: null,
      drinkUntil: null,
    });
    const today = formatDateOnly(new Date());
    const yesterday = addDaysToDateOnly(today, -1);
    const tomorrow = addDaysToDateOnly(today, 1);
    expect(() => consumeBottle(ctx.db, ctx.userId, bottle.id, null, tomorrow)).toThrowError(/future/);
    const consumed = consumeBottle(ctx.db, ctx.userId, bottle.id, 'Finished', yesterday);
    expect(consumed.status).toBe('consumed');
    expect(consumed.consumedAt).toBe(`${yesterday}T12:00:00.000Z`);
  });

  it('updates the finish date of an opened bottle and preserves it when omitted', () => {
    const wine = createWine(ctx.db, ctx.userId, baseWine({ name: 'Opened Edit Wine' }));
    const detail = createVintage(ctx.db, ctx.userId, wine.id, baseVintage());
    const bottle = addBottle(ctx.db, ctx.userId, {
      vintageId: detail.vintages[0].id,
      shelfId: null,
      rowIndex: null,
      colIndex: null,
      purchasePrice: null,
      drinkUntil: null,
    });
    const opened = openBottle(ctx.db, ctx.userId, bottle.id, { reason: 'Dinner', days: 3, openedOn: null });
    const newFinishDate = addDaysToDateOnly(opened.openedDrinkBy as string, 5);
    const updated = updateBottle(ctx.db, ctx.userId, bottle.id, {
      purchasePrice: null,
      drinkUntil: null,
      openedDrinkBy: newFinishDate,
      sources: [],
      sourceNote: null,
    });
    expect(updated.openedDrinkBy).toBe(newFinishDate);
    const unchanged = updateBottle(ctx.db, ctx.userId, bottle.id, {
      purchasePrice: 500,
      drinkUntil: null,
      sources: [],
      sourceNote: null,
    });
    expect(unchanged.openedDrinkBy).toBe(newFinishDate);

    const closedDetail = createVintage(ctx.db, ctx.userId, wine.id, baseVintage({ year: 2021 }));
    const closedBottle = addBottle(ctx.db, ctx.userId, {
      vintageId: closedDetail.vintages.find((v) => v.year === 2021)!.id,
      shelfId: null,
      rowIndex: null,
      colIndex: null,
      purchasePrice: null,
      drinkUntil: null,
    });
    expect(() =>
      updateBottle(ctx.db, ctx.userId, closedBottle.id, {
        purchasePrice: null,
        drinkUntil: null,
        openedDrinkBy: newFinishDate,
        sources: [],
        sourceNote: null,
      }),
    ).toThrowError(/opened bottle/);
  });

  it('exposes effective drink-until on shelf bottles with vintage fallback and bottle override', () => {
    const wine = createWine(ctx.db, ctx.userId, baseWine({ name: 'Shelf Deadline' }));
    const detail = createVintage(ctx.db, ctx.userId, wine.id, baseVintage({ drinkUntil: '2032-03-15' }));
    const shelf = createShelf(ctx.db, ctx.userId, shelfInput({ rows: 1, cols: 2 }));
    addBottle(ctx.db, ctx.userId, {
      vintageId: detail.vintages[0].id,
      shelfId: shelf.id,
      rowIndex: 0,
      colIndex: 0,
      purchasePrice: null,
      drinkUntil: null,
    });
    addBottle(ctx.db, ctx.userId, {
      vintageId: detail.vintages[0].id,
      shelfId: shelf.id,
      rowIndex: 0,
      colIndex: 1,
      purchasePrice: null,
      drinkUntil: '2033-04-01',
    });
    const bottles = getShelfDetail(ctx.db, ctx.userId, shelf.id).bottles;
    expect(bottles.find((b) => b.colIndex === 0)).toMatchObject({
      drinkUntil: null,
      effectiveDrinkUntil: '2032-03-15',
    });
    expect(bottles.find((b) => b.colIndex === 1)).toMatchObject({
      drinkUntil: '2033-04-01',
      effectiveDrinkUntil: '2033-04-01',
    });
  });

  it('bulk add occupies only available cells when the grid is too small', () => {
    const wine = createWine(ctx.db, ctx.userId, baseWine());
    const detail = createVintage(ctx.db, ctx.userId, wine.id, baseVintage());
    const shelf = createShelf(ctx.db, ctx.userId, shelfInput({ rows: 1, cols: 2 }));
    const result = bulkAddBottles(ctx.db, ctx.userId, {
      vintageId: detail.vintages[0].id,
      count: 5,
      shelfId: shelf.id,
      purchasePrice: 900,
      drinkUntil: '2030-01-01',
    });
    expect(result.created).toBe(2);
    expect(getShelfDetail(ctx.db, ctx.userId, shelf.id).bottles.map((b) => [b.rowIndex, b.colIndex])).toEqual([
      [0, 0],
      [0, 1],
    ]);
    const after = getWineDetail(ctx.db, ctx.userId, wine.id);
    expect(after.vintages[0].bottles.every((b) => b.purchasePrice === 900 && b.drinkUntil === '2030-01-01')).toBe(true);
  });

  it('allows opening a bottle with a past date and computes due date from it', () => {
    const wine = createWine(ctx.db, ctx.userId, baseWine({ name: 'Opened Yesterday' }));
    const detail = createVintage(ctx.db, ctx.userId, wine.id, baseVintage());
    const bottle = addBottle(ctx.db, ctx.userId, {
      vintageId: detail.vintages[0].id,
      shelfId: null,
      rowIndex: null,
      colIndex: null,
      purchasePrice: null,
      drinkUntil: null,
    });
    const today = formatDateOnly(new Date());
    const yesterday = addDaysToDateOnly(today, -1);
    const opened = openBottle(ctx.db, ctx.userId, bottle.id, {
      reason: 'Dinner',
      days: 2,
      openedOn: yesterday,
    });
    expect(opened.openedAt?.startsWith(yesterday)).toBe(true);
    expect(opened.openedDrinkBy).toBe(addDaysToDateOnly(yesterday, 2));
    const futureBottle = addBottle(ctx.db, ctx.userId, {
      vintageId: detail.vintages[0].id,
      shelfId: null,
      rowIndex: null,
      colIndex: null,
      purchasePrice: null,
      drinkUntil: null,
    });
    expect(() =>
      openBottle(ctx.db, ctx.userId, futureBottle.id, {
        reason: null,
        days: 3,
        openedOn: addDaysToDateOnly(today, 1),
      }),
    ).toThrowError(/future/);
  });

  it('stores purchase source on bottles, updates bottle details and applies them to bulk bottles', () => {
    const wine = createWine(ctx.db, ctx.userId, baseWine({ name: 'Source Wine' }));
    const detail = createVintage(ctx.db, ctx.userId, wine.id, baseVintage());
    const vintageId = detail.vintages[0].id;
    const bottle = addBottle(ctx.db, ctx.userId, {
      vintageId,
      shelfId: null,
      rowIndex: null,
      colIndex: null,
      purchasePrice: 1000,
      drinkUntil: null,
      sources: ['Shop A', 'Shop B'],
      sourceNote: 'First bottle',
    });
    expect(bottle.sources).toEqual(expect.arrayContaining(['Shop A', 'Shop B']));
    expect(bottle.sourceNote).toBe('First bottle');
    const updated = updateBottle(ctx.db, ctx.userId, bottle.id, {
      purchasePrice: 1100,
      drinkUntil: '2030-01-01',
      sources: ['Shop C'],
      sourceNote: 'Updated',
    });
    expect(updated.purchasePrice).toBe(1100);
    expect(updated.sources).toEqual(['Shop C']);
    expect(updated.sourceNote).toBe('Updated');
    const legacyUpdate = updateBottle(ctx.db, ctx.userId, bottle.id, {
      purchasePrice: 1200,
      drinkUntil: null,
    });
    expect(legacyUpdate.sources).toEqual(['Shop C']);
    const bulk = bulkAddBottles(ctx.db, ctx.userId, {
      vintageId,
      count: 2,
      shelfId: null,
      purchasePrice: 900,
      drinkUntil: null,
      sources: ['Bulk Shop'],
      sourceNote: 'Bulk note',
    });
    expect(bulk.created).toBe(2);
    const after = getWineDetail(ctx.db, ctx.userId, wine.id);
    const bulkBottles = after.vintages[0].bottles.filter((b) => b.id !== bottle.id);
    expect(bulkBottles.every((b) => b.sources.includes('Bulk Shop') && b.sourceNote === 'Bulk note')).toBe(true);
    expect(bulkBottles.every((b) => b.purchasePrice === 900)).toBe(true);
    const sourcesDictionary = listDictionaries(ctx.db, ctx.userId)
      .filter((item) => item.kind === 'source')
      .map((item) => item.name);
    expect(sourcesDictionary).toEqual(expect.arrayContaining(['Shop C', 'Bulk Shop']));
  });

  it('lists only unplaced bottles available for shelf cells', () => {
    const wine = createWine(ctx.db, ctx.userId, baseWine({ name: 'Unplaced Wine' }));
    const detail = createVintage(ctx.db, ctx.userId, wine.id, baseVintage());
    const vintageId = detail.vintages[0].id;
    const shelf = createShelf(ctx.db, ctx.userId, shelfInput({ rows: 2, cols: 2 }));
    const otherShelf = createShelf(ctx.db, ctx.userId, shelfInput({ name: 'Other shelf', rows: 0, cols: 0 }));
    const noShelf = addBottle(ctx.db, ctx.userId, {
      vintageId,
      shelfId: null,
      rowIndex: null,
      colIndex: null,
      purchasePrice: null,
      drinkUntil: null,
    });
    const onShelfNoCell = addBottle(ctx.db, ctx.userId, {
      vintageId,
      shelfId: shelf.id,
      rowIndex: null,
      colIndex: null,
      purchasePrice: null,
      drinkUntil: null,
    });
    const placed = addBottle(ctx.db, ctx.userId, {
      vintageId,
      shelfId: shelf.id,
      rowIndex: 0,
      colIndex: 0,
      purchasePrice: null,
      drinkUntil: null,
    });
    addBottle(ctx.db, ctx.userId, {
      vintageId,
      shelfId: otherShelf.id,
      rowIndex: null,
      colIndex: null,
      purchasePrice: null,
      drinkUntil: null,
    });
    const items = listUnplacedBottles(ctx.db, ctx.userId, shelf.id);
    expect(items.map((item) => item.id).sort()).toEqual([noShelf.id, onShelfNoCell.id].sort());
    expect(items.some((item) => item.id === placed.id)).toBe(false);
  });

  it('supports shelves: last shelf cannot be deleted, deleting a shelf unassigns bottles and logs history', () => {
    const wine = createWine(ctx.db, ctx.userId, baseWine({ name: 'Shelf Wine' }));
    const detail = createVintage(ctx.db, ctx.userId, wine.id, baseVintage());
    const vintageId = detail.vintages[0].id;
    const first = createShelf(ctx.db, ctx.userId, shelfInput({ name: 'First' }));
    expect(() => deleteShelf(ctx.db, ctx.userId, first.id)).toThrowError(/last shelf/);
    const second = createShelf(ctx.db, ctx.userId, shelfInput({ name: 'Second' }));
    const bottle = addBottle(ctx.db, ctx.userId, {
      vintageId,
      shelfId: first.id,
      rowIndex: 0,
      colIndex: 0,
      purchasePrice: null,
      drinkUntil: null,
    });
    deleteShelf(ctx.db, ctx.userId, first.id);
    const after = getWineDetail(ctx.db, ctx.userId, wine.id);
    const movedBottle = after.vintages[0].bottles.find((b) => b.id === bottle.id)!;
    expect(movedBottle.shelfId).toBeNull();
    expect(movedBottle.rowIndex).toBeNull();
    expect(listHistory(ctx.db, ctx.userId, { limit: 10 }).items.some((e) => e.type === 'bottle_moved')).toBe(true);
    expect(() => deleteShelf(ctx.db, ctx.userId, second.id)).toThrowError(/last shelf/);
  });

  it('keeps history snapshots after deleting a vintage or wine and clears stock', () => {
    const wine = createWine(ctx.db, ctx.userId, baseWine({ name: 'Disappearing Wine' }));
    let detail = createVintage(ctx.db, ctx.userId, wine.id, baseVintage({ year: 2018 }));
    const vintageId = detail.vintages[0].id;
    addBottle(ctx.db, ctx.userId, {
      vintageId,
      shelfId: null,
      rowIndex: null,
      colIndex: null,
      purchasePrice: null,
      drinkUntil: null,
    });
    detail = deleteVintage(ctx.db, ctx.userId, vintageId);
    expect(detail.vintages).toHaveLength(0);
    expect(detail.inStock).toBe(0);
    let history = listHistory(ctx.db, ctx.userId, { limit: 50 }).items;
    expect(history[0]).toMatchObject({ type: 'vintage_deleted', wineName: 'Disappearing Wine', vintageYear: 2018 });

    detail = createVintage(ctx.db, ctx.userId, wine.id, baseVintage({ year: 2019 }));
    addBottle(ctx.db, ctx.userId, {
      vintageId: detail.vintages[0].id,
      shelfId: null,
      rowIndex: null,
      colIndex: null,
      purchasePrice: null,
      drinkUntil: null,
    });
    deleteWine(ctx.db, ctx.userId, wine.id);
    expect(() => getWineDetail(ctx.db, ctx.userId, wine.id)).toThrowError(AppError);
    expect(listWines(ctx.db, ctx.userId)).toHaveLength(0);
    history = listHistory(ctx.db, ctx.userId, { limit: 50 }).items;
    expect(history[0]).toMatchObject({ type: 'wine_deleted', wineName: 'Disappearing Wine' });
    expect(history.some((e) => e.type === 'bottle_deleted' && e.wineName === 'Disappearing Wine')).toBe(true);
    expect(history.some((e) => e.wineName === 'Disappearing Wine' && e.vintageYear === 2019)).toBe(true);
  });

  it('returns all vintages matching a duplicate barcode', () => {
    const first = createWine(ctx.db, ctx.userId, baseWine({ name: 'Barcode One' }));
    createVintage(ctx.db, ctx.userId, first.id, baseVintage({ year: 2020, barcode: '460000000001' }));
    const second = createWine(ctx.db, ctx.userId, baseWine({ name: 'Barcode Two' }));
    createVintage(ctx.db, ctx.userId, second.id, baseVintage({ year: 2021, barcode: '460000000001' }));
    const matches = getBarcodeMatches(ctx.db, ctx.userId, '460000000001');
    expect(matches).toHaveLength(2);
    expect(matches.map((m) => m.wineName).sort()).toEqual(['Barcode One', 'Barcode Two']);
    expect(getBarcodeMatches(ctx.db, ctx.userId, 'unknown')).toHaveLength(0);
  });

  it('rejects duplicate vintage year for the same wine but allows it for another wine', () => {
    const wine = createWine(ctx.db, ctx.userId, baseWine());
    createVintage(ctx.db, ctx.userId, wine.id, baseVintage({ year: 2020 }));
    expect(() => createVintage(ctx.db, ctx.userId, wine.id, baseVintage({ year: 2020 }))).toThrowError(
      /already has a vintage/,
    );
    const other = createWine(ctx.db, ctx.userId, baseWine({ name: 'Other' }));
    expect(() => createVintage(ctx.db, ctx.userId, other.id, baseVintage({ year: 2020 }))).not.toThrow();
  });
});

describe('filters, dictionaries and isolation', () => {
  it('filters wines by availability, type, country, grape, food, year, rating and price', () => {
    const fr = createWine(
      ctx.db,
      ctx.userId,
      baseWine({ name: 'French Red', type: 'red', countryCode: 'FR', grapes: ['Cabernet Sauvignon'], foods: ['Beef'] }),
    );
    const frDetail = createVintage(
      ctx.db,
      ctx.userId,
      fr.id,
      baseVintage({ year: 2018, rating: 9, price: 3000, abv: 14 }),
    );
    addBottle(ctx.db, ctx.userId, {
      vintageId: frDetail.vintages[0].id,
      shelfId: null,
      rowIndex: null,
      colIndex: null,
      purchasePrice: null,
      drinkUntil: null,
    });
    const it = createWine(ctx.db, ctx.userId, baseWine({ name: 'Italian White', type: 'white', countryCode: 'IT' }));
    createVintage(ctx.db, ctx.userId, it.id, baseVintage({ year: 2021, rating: 7, price: 1500, abv: 12 }));

    expect(listWines(ctx.db, ctx.userId, {})).toHaveLength(2);
    expect(listWines(ctx.db, ctx.userId, { availability: 'in_stock' }).map((w) => w.name)).toEqual(['French Red']);
    expect(listWines(ctx.db, ctx.userId, { availability: 'out_of_stock' }).map((w) => w.name)).toEqual([
      'Italian White',
    ]);
    expect(listWines(ctx.db, ctx.userId, { type: 'white' }).map((w) => w.name)).toEqual(['Italian White']);
    expect(listWines(ctx.db, ctx.userId, { country: 'fr' }).map((w) => w.name)).toEqual(['French Red']);
    expect(listWines(ctx.db, ctx.userId, { grape: 'cabernet sauvignon' }).map((w) => w.name)).toEqual(['French Red']);
    expect(listWines(ctx.db, ctx.userId, { food: 'Beef' }).map((w) => w.name)).toEqual(['French Red']);
    expect(listWines(ctx.db, ctx.userId, { year: 2021 }).map((w) => w.name)).toEqual(['Italian White']);
    expect(listWines(ctx.db, ctx.userId, { ratingMin: 8 }).map((w) => w.name)).toEqual(['French Red']);
    expect(listWines(ctx.db, ctx.userId, { priceMin: 2000 }).map((w) => w.name)).toEqual(['French Red']);
    expect(listWines(ctx.db, ctx.userId, { abvMax: 13 }).map((w) => w.name)).toEqual(['Italian White']);
    expect(listWines(ctx.db, ctx.userId, { search: 'итальян' })).toHaveLength(0);
    expect(listWines(ctx.db, ctx.userId, { sort: 'avg_price' })[0].name).toBe('French Red');
  });

  it('creates dictionaries per user and prevents duplicates', () => {
    const item = createDictionary(ctx.db, ctx.userId, {
      kind: 'grape',
      name: 'Riesling',
      countryCode: null,
      region: null,
      website: null,
      parentId: null,
    });
    expect(item.name).toBe('Riesling');
    expect(() =>
      createDictionary(ctx.db, ctx.userId, {
        kind: 'grape',
        name: ' riesling ',
        countryCode: null,
        region: null,
        website: null,
        parentId: null,
      }),
    ).toThrowError(/already exists/);
    expect(listDictionaries(ctx.db, ctx.userId).some((d) => d.name === 'Riesling')).toBe(true);
    expect(listDictionaries(ctx.db, ctx.adminId).some((d) => d.name === 'Riesling')).toBe(false);
    expect(listDictionaries(ctx.db, ctx.userId).some((d) => (d.kind as string) === 'volume')).toBe(false);
  });

  it('does not count deleted wines in dictionary usage', () => {
    const wine = createWine(ctx.db, ctx.userId, baseWine({ name: 'Deleted Usage Wine', grapes: ['Malbec'] }));
    const activeWine = createWine(ctx.db, ctx.userId, baseWine({ name: 'Active Usage Wine', grapes: ['Malbec'] }));
    const usage = () =>
      listDictionaries(ctx.db, ctx.userId).find((d) => d.kind === 'grape' && d.name === 'Malbec')?.wineCount;
    expect(usage()).toBe(2);
    deleteWine(ctx.db, ctx.userId, wine.id);
    expect(usage()).toBe(1);
    deleteWine(ctx.db, ctx.userId, activeWine.id);
    expect(usage()).toBe(0);
  });

  it('isolates collections between users and keeps admin out of user data', () => {
    const wine = createWine(ctx.db, ctx.userId, baseWine({ name: 'Private Wine' }));
    const detail = createVintage(ctx.db, ctx.userId, wine.id, baseVintage());
    expect(listWines(ctx.db, ctx.adminId)).toHaveLength(0);
    expect(() => getWineDetail(ctx.db, ctx.adminId, wine.id)).toThrowError(AppError);
    expect(() =>
      addBottle(ctx.db, ctx.adminId, {
        vintageId: detail.vintages[0].id,
        shelfId: null,
        rowIndex: null,
        colIndex: null,
        purchasePrice: null,
        drinkUntil: null,
      }),
    ).toThrowError(AppError);
    expect(listDictionaries(ctx.db, ctx.adminId).some((d) => d.name === 'Private Wine')).toBe(false);
  });
});

describe('dashboard', () => {
  it('includes an opened bottle finish deadline in the drink-soon list', () => {
    const today = dateInTimeZone(new Date(), 'UTC');
    const wine = createWine(ctx.db, ctx.userId, baseWine({ name: 'Opened Soon' }));
    const detail = createVintage(ctx.db, ctx.userId, wine.id, baseVintage({ year: 2022, drinkUntil: null }));
    const vintageId = detail.vintages[0].id;
    const bottle = addBottle(ctx.db, ctx.userId, {
      vintageId,
      shelfId: null,
      rowIndex: null,
      colIndex: null,
      purchasePrice: null,
      drinkUntil: null,
    });
    addBottle(ctx.db, ctx.userId, {
      vintageId,
      shelfId: null,
      rowIndex: null,
      colIndex: null,
      purchasePrice: null,
      drinkUntil: null,
    });
    openBottle(ctx.db, ctx.userId, bottle.id, { reason: null, days: 3, openedOn: today });

    const dashboard = getDashboard(ctx.db, ctx.userId, 'UTC');
    expect(dashboard.soon).toHaveLength(1);
    expect(dashboard.soon[0]).toMatchObject({
      bottleId: bottle.id,
      status: 'opened',
      drinkUntil: addDays(today, 3),
      daysLeft: 3,
    });
  });

  it('sums total spent across in-stock and consumed bottles, excluding deleted ones', () => {
    const wine = createWine(ctx.db, ctx.userId, baseWine({ name: 'Spent Total' }));
    const detail = createVintage(ctx.db, ctx.userId, wine.id, baseVintage({ year: 2020, price: 1000 }));
    const vintageId = detail.vintages[0].id;
    const add = (purchasePrice: number | null) =>
      addBottle(ctx.db, ctx.userId, {
        vintageId,
        shelfId: null,
        rowIndex: null,
        colIndex: null,
        purchasePrice,
        drinkUntil: null,
      });
    const consumed = add(null);
    add(1200);
    const deleted = add(900);
    consumeBottle(ctx.db, ctx.userId, consumed.id);
    deleteBottle(ctx.db, ctx.userId, deleted.id);

    const dashboard = getDashboard(ctx.db, ctx.userId, 'UTC');
    expect(dashboard.totalSpent).toBe(2200);
  });

  it('finds the oldest and youngest wines by vintage even without bottles', () => {
    const older = createWine(ctx.db, ctx.userId, baseWine({ name: 'Older' }));
    createVintage(ctx.db, ctx.userId, older.id, baseVintage({ year: 1998 }));
    const younger = createWine(ctx.db, ctx.userId, baseWine({ name: 'Younger' }));
    createVintage(ctx.db, ctx.userId, younger.id, baseVintage({ year: 2021 }));

    const dashboard = getDashboard(ctx.db, ctx.userId, 'UTC');
    expect(dashboard.oldest).toMatchObject({ year: 1998, wineId: older.id, wineName: 'Older' });
    expect(dashboard.youngest).toMatchObject({ year: 2021, wineId: younger.id, wineName: 'Younger' });
    expect(dashboard.bottleCount).toBe(0);
  });
});

describe('reminders', () => {
  it('sends drink-before reminder 14 days ahead once and opened-bottle reminder when due', async () => {
    const now = new Date('2026-03-10T08:00:00.000Z');
    const today = formatDateOnly(now);
    const wine = createWine(ctx.db, ctx.userId, baseWine({ name: 'Reminder Wine' }));
    const detail = createVintage(ctx.db, ctx.userId, wine.id, baseVintage({ year: 2015, drinkUntil: null }));
    const vintageId = detail.vintages[0].id;
    addBottle(ctx.db, ctx.userId, {
      vintageId,
      shelfId: null,
      rowIndex: null,
      colIndex: null,
      purchasePrice: null,
      drinkUntil: addDaysToDateOnly(today, 14),
    });
    let summary = await runReminders(ctx.db, ctx.mailer, now);
    expect(summary.emailsSent).toBe(1);
    expect(summary.items).toBe(1);
    expect(ctx.mailer.sent[0].to).toBe('user@test.local');
    expect(ctx.mailer.sent[0].text).toContain('Reminder Wine');
    summary = await runReminders(ctx.db, ctx.mailer, now);
    expect(summary.emailsSent).toBe(0);

    // opened bottle due today is included in a new digest
    const second = addBottle(ctx.db, ctx.userId, {
      vintageId,
      shelfId: null,
      rowIndex: null,
      colIndex: null,
      purchasePrice: null,
      drinkUntil: null,
    });
    openBottle(ctx.db, ctx.userId, second.id, { reason: 'Dinner', days: 3, openedOn: null });
    ctx.db.prepare('UPDATE bottles SET opened_drink_by = ? WHERE id = ?').run(today, second.id);
    summary = await runReminders(ctx.db, ctx.mailer, now);
    expect(summary.emailsSent).toBe(1);
    expect(summary.items).toBe(1);
    expect(ctx.mailer.sent[1].text).toContain('Открытая бутылка');
    // same opened reminder is not sent again
    summary = await runReminders(ctx.db, ctx.mailer, now);
    expect(summary.emailsSent).toBe(0);
  });

  it('skips users with reminders disabled and does nothing without SMTP', async () => {
    const now = new Date('2026-03-10T08:00:00.000Z');
    const today = formatDateOnly(now);
    const wine = createWine(ctx.db, ctx.userId, baseWine({ name: 'No Mail Wine' }));
    const detail = createVintage(ctx.db, ctx.userId, wine.id, baseVintage());
    addBottle(ctx.db, ctx.userId, {
      vintageId: detail.vintages[0].id,
      shelfId: null,
      rowIndex: null,
      colIndex: null,
      purchasePrice: null,
      drinkUntil: addDaysToDateOnly(today, 14),
    });
    ctx.db.prepare('UPDATE users SET reminders_enabled = 0 WHERE id = ?').run(ctx.userId);
    let summary = await runReminders(ctx.db, ctx.mailer, now);
    expect(summary.emailsSent).toBe(0);
    ctx.db.prepare('UPDATE users SET reminders_enabled = 1 WHERE id = ?').run(ctx.userId);
    summary = await runReminders(ctx.db, { ...ctx.mailer, configured: false, send: async () => false }, now);
    expect(summary.skippedNoSmtp).toBe(true);
    expect(summary.emailsSent).toBe(0);
  });

  it('sends push reminders without SMTP, prunes gone subscriptions and avoids duplicates', async () => {
    const now = new Date('2026-03-10T08:00:00.000Z');
    const today = formatDateOnly(now);
    const wine = createWine(ctx.db, ctx.userId, baseWine({ name: 'Push Wine' }));
    const detail = createVintage(ctx.db, ctx.userId, wine.id, baseVintage());
    addBottle(ctx.db, ctx.userId, {
      vintageId: detail.vintages[0].id,
      shelfId: null,
      rowIndex: null,
      colIndex: null,
      purchasePrice: null,
      drinkUntil: addDaysToDateOnly(today, 14),
    });
    const deliveries: Array<{ endpoint: string; payload: { title: string; body: string; url: string } }> = [];
    const push = createPushService(ctx.db, ctx.env, async (subscription, payload) => {
      if (subscription.endpoint.endsWith('/gone')) {
        const error = new Error('Gone') as Error & { statusCode: number };
        error.statusCode = 410;
        throw error;
      }
      deliveries.push({ endpoint: subscription.endpoint, payload: JSON.parse(payload) });
    });
    push.saveSubscription(ctx.userId, {
      endpoint: 'https://push.test/ok',
      keys: { p256dh: 'key-1', auth: 'auth-1' },
    });
    push.saveSubscription(ctx.userId, {
      endpoint: 'https://push.test/gone',
      keys: { p256dh: 'key-2', auth: 'auth-2' },
    });
    const noMailer = { ...ctx.mailer, configured: false, send: async () => false };
    let summary = await runReminders(ctx.db, noMailer, now, push);
    expect(summary.pushesSent).toBe(1);
    expect(summary.emailsSent).toBe(0);
    expect(deliveries).toHaveLength(1);
    expect(deliveries[0].payload.title).toContain('StassieWine');
    expect(deliveries[0].payload.body).toContain('Push Wine');
    expect(deliveries[0].payload.url).toBe('/');
    expect(push.countSubscriptions(ctx.userId)).toBe(1);

    summary = await runReminders(ctx.db, noMailer, now, push);
    expect(summary.pushesSent).toBe(0);
    expect(deliveries).toHaveLength(1);
  });

  it('manages push subscriptions over HTTP and requires a subscription for a test push', async () => {
    const status = await ctx.app.inject({
      method: 'GET',
      url: '/api/push/status',
      headers: { cookie: ctx.userCookie },
    });
    expect(status.statusCode).toBe(200);
    expect(status.json().subscriptions).toBe(0);
    expect(status.json().emailConfigured).toBe(true);
    expect(status.json().publicKey.length).toBeGreaterThan(20);

    const saved = await ctx.app.inject({
      method: 'POST',
      url: '/api/push/subscriptions',
      headers: { cookie: ctx.userCookie },
      payload: { endpoint: 'https://push.test/http-1', keys: { p256dh: 'p', auth: 'a' } },
    });
    expect(saved.statusCode).toBe(200);
    expect(saved.json()).toMatchObject({ ok: true, subscriptions: 1 });

    const withoutSubscription = await ctx.app.inject({
      method: 'POST',
      url: '/api/push/test',
      headers: { cookie: ctx.adminCookie },
      payload: {},
    });
    expect(withoutSubscription.statusCode).toBe(400);

    const removed = await ctx.app.inject({
      method: 'DELETE',
      url: '/api/push/subscriptions',
      headers: { cookie: ctx.userCookie },
      payload: {},
    });
    expect(removed.statusCode).toBe(200);
    expect(removed.json()).toMatchObject({ ok: true, subscriptions: 0 });
  });
});

describe('settings', () => {
  it('persists the selected theme preset in user settings', async () => {
    const response = await ctx.app.inject({
      method: 'PUT',
      url: '/api/settings',
      headers: { cookie: ctx.userCookie },
      payload: {
        locale: 'ru',
        currency: 'RUB',
        gridColumns: null,
        compactList: false,
        theme: 'dark',
        primaryColor: 'grape',
        themePreset: 'warm',
        remindersEnabled: true,
        notifyEmail: null,
        timezone: 'UTC',
      },
    });
    expect(response.statusCode).toBe(200);
    expect(response.json().user).toMatchObject({
      theme: 'dark',
      primaryColor: 'grape',
      themePreset: 'warm',
    });
  });
});

describe('AI configuration and fallback', () => {
  it('requires configuration, encrypts keys at rest and exposes no plaintext', async () => {
    const wine = createWine(ctx.db, ctx.userId, baseWine({ name: 'AI Wine' }));
    await expect(suggestFoodPairings(ctx.db, ctx.env, ctx.userId, wine.id)).rejects.toMatchObject({
      code: 'AI_NOT_CONFIGURED',
    });
    expect(getAiSettingsView(ctx.db, ctx.env, ctx.userId).configured).toBe(false);
    const view = updateAiSettings(ctx.db, ctx.env, ctx.userId, {
      baseUrl: 'https://ai.example.com/v1',
      model: 'vision-model',
      apiKey: 'sk-super-secret',
    });
    expect(view).toMatchObject({
      configured: true,
      baseUrl: 'https://ai.example.com/v1',
      model: 'vision-model',
      hasKey: true,
    });
    const row = ctx.db.prepare('SELECT api_key_enc FROM user_ai_settings WHERE user_id = ?').get(ctx.userId) as {
      api_key_enc: string;
    };
    expect(row.api_key_enc).not.toContain('sk-super-secret');
    // updating without apiKey keeps the existing key
    const kept = updateAiSettings(ctx.db, ctx.env, ctx.userId, { baseUrl: 'https://ai.example.com/v1', model: 'm2' });
    expect(kept.hasKey).toBe(true);
    // empty clears it
    const cleared = updateAiSettings(ctx.db, ctx.env, ctx.userId, {
      baseUrl: 'https://ai.example.com/v1',
      model: 'm2',
      apiKey: '',
    });
    expect(cleared.configured).toBe(false);
  });

  it('accepts an AI food suggestion into dictionaries and removes it from suggestions', () => {
    const wine = createWine(ctx.db, ctx.userId, baseWine({ name: 'Food Wine' }));
    const suggestionId = 'suggestion-1';
    ctx.db
      .prepare('INSERT INTO wine_food_suggestions (id, wine_id, user_id, name, created_at) VALUES (?, ?, ?, ?, ?)')
      .run(suggestionId, wine.id, ctx.userId, 'Roast duck', new Date().toISOString());
    expect(getWineDetail(ctx.db, ctx.userId, wine.id).foodSuggestions).toHaveLength(1);
    acceptFoodSuggestion(ctx.db, ctx.userId, suggestionId);
    const after = getWineDetail(ctx.db, ctx.userId, wine.id);
    expect(after.foodSuggestions).toHaveLength(0);
    expect(after.foods).toContain('Roast duck');
  });

  it('has no public registration endpoint and protects API routes', async () => {
    const register = await ctx.app.inject({ method: 'POST', url: '/api/auth/register', payload: {} });
    expect(register.statusCode).toBe(404);
    const anonymous = await ctx.app.inject({ method: 'GET', url: '/api/wines' });
    expect(anonymous.statusCode).toBe(401);
    const me = await ctx.app.inject({ method: 'GET', url: '/api/auth/me', headers: { cookie: ctx.userCookie } });
    expect(me.statusCode).toBe(200);
    expect(me.json().user.email).toBe('user@test.local');
    const adminOnly = await ctx.app.inject({
      method: 'GET',
      url: '/api/admin/users',
      headers: { cookie: ctx.userCookie },
    });
    expect(adminOnly.statusCode).toBe(403);
    const adminList = await ctx.app.inject({
      method: 'GET',
      url: '/api/admin/users',
      headers: { cookie: ctx.adminCookie },
    });
    expect(adminList.statusCode).toBe(200);
    expect(adminList.json().users).toHaveLength(2);
  });

  it('creates users only via admin and serves isolated API data', async () => {
    const created = await ctx.app.inject({
      method: 'POST',
      url: '/api/admin/users',
      headers: { cookie: ctx.adminCookie },
      payload: { email: 'new@test.local', password: 'newpassword123', role: 'user', locale: 'en', currency: 'USD' },
    });
    expect(created.statusCode).toBe(200);
    expect(created.json().user.email).toBe('new@test.local');

    const createdWine = await ctx.app.inject({
      method: 'POST',
      url: '/api/wines',
      headers: { cookie: ctx.userCookie },
      payload: baseWine({ name: 'API Wine', grapes: ['Syrah'] }),
    });
    expect(createdWine.statusCode).toBe(200);
    const wineId = createdWine.json().wine.id;
    const adminWines = await ctx.app.inject({ method: 'GET', url: '/api/wines', headers: { cookie: ctx.adminCookie } });
    expect(adminWines.json().items).toHaveLength(0);
    const adminWine = await ctx.app.inject({
      method: 'GET',
      url: `/api/wines/${wineId}`,
      headers: { cookie: ctx.adminCookie },
    });
    expect(adminWine.statusCode).toBe(404);
  });

  it('runs the full shelf grid flow over HTTP and validates occupied cells', async () => {
    const wineResponse = await ctx.app.inject({
      method: 'POST',
      url: '/api/wines',
      headers: { cookie: ctx.userCookie },
      payload: baseWine({ name: 'HTTP Wine' }),
    });
    const wineId = wineResponse.json().wine.id;
    const vintageResponse = await ctx.app.inject({
      method: 'POST',
      url: `/api/wines/${wineId}/vintages`,
      headers: { cookie: ctx.userCookie },
      payload: baseVintage({ year: 2022 }),
    });
    const vintageId = vintageResponse.json().wine.vintages[0].id;
    const shelfResponse = await ctx.app.inject({
      method: 'POST',
      url: '/api/shelves',
      headers: { cookie: ctx.userCookie },
      payload: shelfInput({ rows: 1, cols: 1 }),
    });
    expect(shelfResponse.statusCode).toBe(200);
    const shelfId = shelfResponse.json().shelf.id;
    const first = await ctx.app.inject({
      method: 'POST',
      url: '/api/bottles',
      headers: { cookie: ctx.userCookie },
      payload: { vintageId, shelfId, rowIndex: 0, colIndex: 0, purchasePrice: null, drinkUntil: null },
    });
    expect(first.statusCode).toBe(200);
    const second = await ctx.app.inject({
      method: 'POST',
      url: '/api/bottles',
      headers: { cookie: ctx.userCookie },
      payload: { vintageId, shelfId, rowIndex: 0, colIndex: 0, purchasePrice: null, drinkUntil: null },
    });
    expect(second.statusCode).toBe(409);
    expect(second.json().error.code).toBe('CELL_OCCUPIED');
    const dashboard = await ctx.app.inject({
      method: 'GET',
      url: '/api/dashboard',
      headers: { cookie: ctx.userCookie },
    });
    expect(dashboard.json().dashboard.bottleCount).toBe(1);
  });
});

describe('AI provider calls (mocked fetch)', () => {
  it('suggests food pairings without mutating manual notes', async () => {
    updateAiSettings(ctx.db, ctx.env, ctx.userId, {
      baseUrl: 'https://ai.example.com/v1',
      model: 'test-model',
      apiKey: 'test-key',
    });
    const wine = createWine(ctx.db, ctx.userId, baseWine({ name: 'Mock AI Wine' }));
    createVintage(ctx.db, ctx.userId, wine.id, baseVintage({ year: 2015, tastingNotes: 'Manual note' }));
    const originalFetch = globalThis.fetch;
    const calls: Array<{ url: string; body: any }> = [];
    globalThis.fetch = (async (input: any, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body ?? '{}'));
      calls.push({ url: String(input), body });
      const content = JSON.stringify({ pairings: ['Roast duck', 'Mushroom risotto'] });
      return new Response(JSON.stringify({ choices: [{ message: { content } }] }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    }) as typeof fetch;
    try {
      const suggestions = await suggestFoodPairings(ctx.db, ctx.env, ctx.userId, wine.id);
      expect(suggestions.map((s) => s.name)).toEqual(['Roast duck', 'Mushroom risotto']);
      const detail = getWineDetail(ctx.db, ctx.userId, wine.id);
      expect(detail.foodSuggestions).toHaveLength(2);
      expect(detail.vintages[0].tastingNotes).toBe('Manual note');
      expect(calls[0].url).toBe('https://ai.example.com/v1/chat/completions');
      expect(calls[0].body.model).toBe('test-model');
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('searches the web and autofills a wine draft with normalized fields and sources', async () => {
    updateAiSettings(ctx.db, ctx.env, ctx.userId, {
      baseUrl: 'https://ai.example.com/v1',
      model: 'test-model',
      apiKey: 'test-key',
    });
    const originalFetch = globalThis.fetch;
    const requestedUrls: string[] = [];
    let chatPrompt = '';
    globalThis.fetch = (async (input: any, init?: RequestInit) => {
      const url = String(input);
      requestedUrls.push(url);
      if (url.startsWith('https://html.duckduckgo.com/html/')) {
        const html = `<html><body>
          <a rel="nofollow" class="result__a" href="https://producer.example/chateau-test">Château Test — official site</a>
          <a class="result__snippet" href="https://producer.example/chateau-test">Château Test is a red Bordeaux blend from Margaux.</a>
        </body></html>`;
        return new Response(html, { status: 200, headers: { 'content-type': 'text/html' } });
      }
      if (url.startsWith('https://producer.example/chateau-test')) {
        const html = `<html><head><script>ignore()</script></head><body><h1>Château Test</h1><p>Red wine, dry, 750 ml, 13.5% ABV, Cabernet Sauvignon and Merlot, Margaux, France. Pair with beef.</p></body></html>`;
        return new Response(html, { status: 200, headers: { 'content-type': 'text/html' } });
      }
      if (url.endsWith('/chat/completions')) {
        const body = JSON.parse(String(init?.body ?? '{}'));
        chatPrompt = JSON.stringify(body.messages ?? []);
        const content = JSON.stringify({
          wine: {
            name: 'Château Test',
            type: 'red',
            sweetness: 'dry',
            volumeMl: 750,
            countryCode: 'France',
            region: 'Margaux',
            appellation: 'AOC Margaux',
            grapes: ['Cabernet Sauvignon', 'Merlot'],
            foods: ['Beef'],
            attributes: ['oak-aged'],
            vineyards: [],
            boughtAt: [],
            sourceNote: null,
            note: 'Классический красный бордо.',
          },
          vintage: {
            year: 2019,
            abv: 13.5,
            barcode: null,
            price: null,
            drinkUntil: null,
            comment: null,
            tastingNotes: null,
          },
          missingFields: [],
          usedSources: ['https://producer.example/chateau-test'],
        });
        return new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status: 200 });
      }
      return new Response('not found', { status: 404 });
    }) as typeof fetch;
    try {
      const draft = await autofillWine(ctx.db, ctx.env, ctx.userId, { query: 'Château Test 2019', files: [] });
      expect(requestedUrls[0]).toContain('html.duckduckgo.com/html');
      expect(requestedUrls.some((url) => url.startsWith('https://producer.example/chateau-test'))).toBe(true);
      expect(chatPrompt).toContain('Château Test is a red Bordeaux blend');
      expect(draft.wine).toMatchObject({
        name: 'Château Test',
        type: 'red',
        sweetness: 'dry',
        volumeMl: 750,
        countryCode: 'FR',
        region: 'Margaux',
        appellation: 'AOC Margaux',
        grapes: ['Cabernet Sauvignon', 'Merlot'],
        foods: ['Beef'],
      });
      expect(draft.vintage).toMatchObject({ year: 2019, abv: 13.5 });
      expect(draft.webSearchUsed).toBe(true);
      expect(draft.webSources).toEqual([
        { title: 'Château Test — official site', url: 'https://producer.example/chateau-test' },
      ]);
      expect(draft.missingFields).not.toContain('name');
      expect(draft.duplicateWineId).toBeNull();
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('lists provider models with the saved key when no key is passed', async () => {
    updateAiSettings(ctx.db, ctx.env, ctx.userId, {
      baseUrl: 'https://ai.example.com/v1',
      model: 'test-model',
      apiKey: 'test-key',
    });
    const originalFetch = globalThis.fetch;
    let authorization = '';
    globalThis.fetch = (async (_input: any, init?: RequestInit) => {
      authorization = (init?.headers as Record<string, string>)?.authorization ?? '';
      return new Response(JSON.stringify({ data: [{ id: 'model-b' }, { id: 'model-a' }] }), { status: 200 });
    }) as typeof fetch;
    try {
      const result = await listAiModels(ctx.db, ctx.env, ctx.userId, { baseUrl: 'https://ai.example.com/v1' });
      expect(result.models).toEqual(['model-a', 'model-b']);
      expect(authorization).toBe('Bearer test-key');
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});

describe('photo kinds', () => {
  const insertPhoto = (id: string, wineId: string, vintageId: string | null, kind: string) => {
    ctx.db
      .prepare(
        `INSERT INTO wine_photos (id, user_id, wine_id, vintage_id, kind, file_name, thumb_name, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(id, ctx.userId, wineId, vintageId, kind, `${id}.webp`, `${id}.thumb.webp`, '2026-01-01T00:00:00.000Z');
  };

  it('updates wine photo kind and keeps vintage photos fixed', () => {
    const wine = createWine(ctx.db, ctx.userId, baseWine({ name: 'Photo Test' }));
    insertPhoto('photo-wine', wine.id, null, 'face');
    const updated = updatePhotoKind(ctx.db, ctx.userId, 'photo-wine', 'back_label');
    expect(updated.kind).toBe('back_label');
    expect(() => updatePhotoKind(ctx.db, ctx.userId, 'photo-wine', 'vintage')).toThrow();

    const vintageId = createVintage(ctx.db, ctx.userId, wine.id, baseVintage({ year: 2020 })).vintages[0].id;
    insertPhoto('photo-vintage', wine.id, vintageId, 'vintage');
    expect(() => updatePhotoKind(ctx.db, ctx.userId, 'photo-vintage', 'face')).toThrow();
    expect(updatePhotoKind(ctx.db, ctx.userId, 'photo-vintage', 'vintage').kind).toBe('vintage');
    expect(() => updatePhotoKind(ctx.db, ctx.adminId, 'photo-wine', 'back')).toThrow();
  });
});
