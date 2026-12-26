import { z } from 'zod';

export const WINE_TYPES = [
  'white',
  'red',
  'rose',
  'sparkling',
  'dessert',
  'fortified',
  'orange',
  'federweisser',
  'federweisser_rot',
] as const;
export const SWEETNESS_LEVELS = ['dry', 'semi_dry', 'semi_sweet', 'sweet', 'feinherb'] as const;
export const BOTTLE_STATUSES = ['closed', 'opened', 'consumed', 'deleted'] as const;
export const PHOTO_KINDS = ['face', 'back', 'front_label', 'back_label', 'vintage'] as const;
export const WINE_PHOTO_KINDS = PHOTO_KINDS.filter((kind) => kind !== 'vintage');
export const DICTIONARY_KINDS = ['grape', 'region', 'appellation', 'vineyard', 'food', 'attribute', 'source'] as const;
export const HISTORY_EVENT_TYPES = [
  'bottle_added',
  'bottle_opened',
  'bottle_consumed',
  'bottle_deleted',
  'bottle_open_cancelled',
  'bottle_moved',
  'wine_added',
  'wine_deleted',
  'vintage_deleted',
] as const;

export const LOCALES = ['ru', 'en'] as const;
export const CURRENCIES = ['RUB', 'USD', 'EUR'] as const;
export const THEME_MODES = ['auto', 'light', 'dark'] as const;
export const THEME_PRESETS = ['classic', 'warm', 'cool', 'tinted'] as const;
export const MANTINE_PRIMARY_COLORS = [
  'red',
  'pink',
  'grape',
  'violet',
  'indigo',
  'blue',
  'cyan',
  'teal',
  'green',
  'lime',
  'yellow',
  'orange',
] as const;

export const wineTypeSchema = z.enum(WINE_TYPES);
export const sweetnessSchema = z.enum(SWEETNESS_LEVELS);
export const bottleStatusSchema = z.enum(BOTTLE_STATUSES);
export const photoKindSchema = z.enum(PHOTO_KINDS);
export const photoKindUpdateSchema = z.object({ kind: photoKindSchema });
export const dictionaryKindSchema = z.enum(DICTIONARY_KINDS);
export const localeSchema = z.enum(LOCALES);
export const currencySchema = z.enum(CURRENCIES);
export const themeModeSchema = z.enum(THEME_MODES);
export const themePresetSchema = z.enum(THEME_PRESETS);
export const primaryColorSchema = z.enum(MANTINE_PRIMARY_COLORS);

export type WineType = z.infer<typeof wineTypeSchema>;
export type Sweetness = z.infer<typeof sweetnessSchema>;
export type BottleStatus = z.infer<typeof bottleStatusSchema>;
export type PhotoKind = z.infer<typeof photoKindSchema>;
export type DictionaryKind = z.infer<typeof dictionaryKindSchema>;
export type Locale = z.infer<typeof localeSchema>;
export type Currency = z.infer<typeof currencySchema>;
export type ThemeMode = z.infer<typeof themeModeSchema>;
export type ThemePreset = z.infer<typeof themePresetSchema>;
export type PrimaryColor = z.infer<typeof primaryColorSchema>;
export type HistoryEventType = (typeof HISTORY_EVENT_TYPES)[number];

const text = (max = 4000) => z.string().trim().max(max);
const nullableText = (max = 4000) =>
  text(max)
    .nullish()
    .transform((value) => (value ? value : null));
const isoDate = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Expected YYYY-MM-DD')
  .nullable();
const isoDateNullish = isoDate
  .optional()
  .transform((value) => value ?? null)
  .nullable()
  .transform((value) => (value === '' ? null : value));
const optionalIsoDate = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Expected YYYY-MM-DD')
  .nullable()
  .transform((value) => (value === '' ? null : value))
  .optional();

export const loginSchema = z.object({
  email: z.string().trim().email().max(200),
  password: z.string().min(1).max(200),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(200),
  newPassword: z.string().min(8).max(200),
});

export const adminUserCreateSchema = z.object({
  email: z.string().trim().email().max(200),
  password: z.string().min(8).max(200),
  role: z.enum(['admin', 'user']).default('user'),
  locale: localeSchema.default('ru'),
  currency: currencySchema.default('RUB'),
});
export const adminUserUpdateSchema = z.object({
  isActive: z.boolean().optional(),
  role: z.enum(['admin', 'user']).optional(),
  password: z.string().min(8).max(200).optional(),
});

export const settingsSchema = z.object({
  locale: localeSchema,
  currency: currencySchema,
  gridColumns: z
    .number()
    .int()
    .min(1)
    .max(12)
    .nullish()
    .transform((v) => v ?? null),
  compactList: z.boolean(),
  theme: themeModeSchema,
  primaryColor: primaryColorSchema,
  themePreset: themePresetSchema.default('classic'),
  remindersEnabled: z.boolean(),
  notifyEmail: z
    .string()
    .trim()
    .email()
    .max(200)
    .nullish()
    .or(z.literal(''))
    .transform((v) => (v ? v : null)),
  timezone: z.string().trim().min(1).max(80),
});
export type SettingsInput = z.infer<typeof settingsSchema>;

export const pushSubscriptionSchema = z.object({
  endpoint: z.string().trim().url().max(2000),
  keys: z.object({
    p256dh: z.string().trim().min(1).max(500),
    auth: z.string().trim().min(1).max(500),
  }),
});
export type PushSubscriptionInput = z.infer<typeof pushSubscriptionSchema>;

export const pushUnsubscribeSchema = z.object({
  endpoint: z.string().trim().min(1).max(2000).optional(),
});
export type PushUnsubscribeInput = z.infer<typeof pushUnsubscribeSchema>;

export const dictionaryInputSchema = z.object({
  kind: dictionaryKindSchema,
  name: z.string().trim().min(1).max(200),
  countryCode: z
    .string()
    .trim()
    .max(2)
    .nullish()
    .transform((v) => (v ? v.toUpperCase() : null)),
  region: nullableText(200),
  website: nullableText(500),
  parentId: nullableText(80),
});
export type DictionaryInput = z.infer<typeof dictionaryInputSchema>;

const stringList = z
  .array(z.string().trim().min(1).max(200))
  .max(200)
  .default([])
  .transform((items) => [...new Map(items.map((item) => [item.toLowerCase(), item])).values()]);

export const wineInputSchema = z.object({
  name: text(200).min(1),
  type: wineTypeSchema,
  sweetness: sweetnessSchema,
  volumeMl: z
    .number()
    .int()
    .positive()
    .max(100000)
    .nullish()
    .transform((v) => v ?? null),
  countryCode: z
    .string()
    .trim()
    .regex(/^[A-Za-z]{2}$/)
    .nullish()
    .or(z.literal(''))
    .transform((v) => (v ? v.toUpperCase() : null)),
  region: nullableText(200),
  appellation: nullableText(200),
  grapes: stringList,
  foods: stringList,
  attributes: stringList,
  vineyards: stringList,
  note: nullableText(4000),
});
export type WineInput = z.infer<typeof wineInputSchema>;

export const vintageInputSchema = z.object({
  year: z.number().int().min(1700).max(2200),
  abv: z
    .number()
    .min(0)
    .max(100)
    .nullish()
    .transform((v) => (v == null ? null : v)),
  barcode: nullableText(100),
  price: z
    .number()
    .min(0)
    .max(100000000)
    .nullish()
    .transform((v) => (v == null ? null : v)),
  drinkUntil: isoDateNullish,
  rating: z
    .number()
    .min(0)
    .max(10)
    .nullish()
    .transform((v) => (v == null ? null : v)),
  comment: nullableText(4000),
  tastingNotes: nullableText(8000),
});
export type VintageInput = z.infer<typeof vintageInputSchema>;

export const bottleInputSchema = z.object({
  vintageId: z.string().min(1),
  shelfId: nullableText(80),
  rowIndex: z
    .number()
    .int()
    .min(0)
    .nullish()
    .transform((v) => (v == null ? null : v)),
  colIndex: z
    .number()
    .int()
    .min(0)
    .nullish()
    .transform((v) => (v == null ? null : v)),
  purchasePrice: z
    .number()
    .min(0)
    .max(100000000)
    .nullish()
    .transform((v) => (v == null ? null : v)),
  drinkUntil: isoDateNullish,
  sources: z.array(z.string().trim().min(1).max(200)).max(50).optional(),
  sourceNote: z
    .string()
    .trim()
    .max(2000)
    .nullish()
    .transform((v) => (v ? v : null))
    .optional(),
});
export type BottleInput = z.infer<typeof bottleInputSchema>;

export const bottleUpdateSchema = z.object({
  purchasePrice: bottleInputSchema.shape.purchasePrice,
  drinkUntil: bottleInputSchema.shape.drinkUntil,
  openedDrinkBy: optionalIsoDate,
  sources: bottleInputSchema.shape.sources,
  sourceNote: bottleInputSchema.shape.sourceNote,
});
export type BottleUpdate = z.infer<typeof bottleUpdateSchema>;

export const bulkBottlesSchema = z.object({
  vintageId: z.string().min(1),
  count: z.number().int().min(1).max(500),
  shelfId: nullableText(80),
  purchasePrice: bottleInputSchema.shape.purchasePrice,
  drinkUntil: bottleInputSchema.shape.drinkUntil,
  sources: bottleInputSchema.shape.sources,
  sourceNote: bottleInputSchema.shape.sourceNote,
});
export type BulkBottlesInput = z.infer<typeof bulkBottlesSchema>;

export const bottleLocationSchema = z.object({
  shelfId: nullableText(80),
  rowIndex: z
    .number()
    .int()
    .min(0)
    .nullish()
    .transform((v) => (v == null ? null : v)),
  colIndex: z
    .number()
    .int()
    .min(0)
    .nullish()
    .transform((v) => (v == null ? null : v)),
});
export type BottleLocationInput = z.infer<typeof bottleLocationSchema>;

export const openBottleSchema = z.object({
  reason: nullableText(1000),
  days: z.number().int().min(1).max(365).default(3),
  openedOn: isoDateNullish,
});
export type OpenBottleInput = z.infer<typeof openBottleSchema>;

export const noteSchema = z.object({ note: nullableText(1000) });

export const consumeBottleSchema = z.object({
  note: nullableText(1000),
  consumedOn: optionalIsoDate,
});
export type ConsumeBottleInput = z.infer<typeof consumeBottleSchema>;

const labels = z.array(z.string().trim().max(100)).max(100).default([]);

export const shelfInputSchema = z
  .object({
    name: text(120).min(1),
    description: nullableText(2000),
    location: nullableText(300),
    rows: z.number().int().min(0).max(100),
    cols: z.number().int().min(0).max(100),
    rowLabels: labels,
    colLabels: labels,
    transpose: z.boolean().default(false),
  })
  .refine((value) => (value.rows === 0) === (value.cols === 0), {
    message: 'Grid dimensions must be both zero or both positive',
    path: ['cols'],
  });
export type ShelfInput = z.infer<typeof shelfInputSchema>;

export const aiSettingsSchema = z.object({
  baseUrl: z.string().trim().url().max(500),
  model: z.string().trim().min(1).max(200),
  apiKey: z.string().max(1000).optional(),
});
export type AiSettingsInput = z.infer<typeof aiSettingsSchema>;

export const aiSourceSchema = z.object({
  title: z.string().max(300),
  url: z.string().max(1000),
});

export const aiRecognizeDraftSchema = z.object({
  wine: z.object({
    name: nullableText(200),
    type: wineTypeSchema.nullable(),
    sweetness: sweetnessSchema.nullable(),
    volumeMl: z.number().positive().nullable(),
    countryCode: z.string().max(2).nullable(),
    region: nullableText(200),
    appellation: nullableText(200),
    grapes: z.array(z.string()).default([]),
    foods: z.array(z.string()).default([]),
    attributes: z.array(z.string()).default([]),
    vineyards: z.array(z.string()).default([]),
    boughtAt: z.array(z.string()).default([]),
    sourceNote: nullableText(1000),
    note: nullableText(3000),
  }),
  vintage: z.object({
    year: z.number().int().min(1700).max(2200).nullable(),
    abv: z.number().min(0).max(100).nullable(),
    barcode: nullableText(100),
    price: z.number().min(0).nullable(),
    drinkUntil: isoDateNullish,
    comment: nullableText(2000),
    tastingNotes: nullableText(4000),
  }),
  missingFields: z.array(z.string()).default([]),
  webSources: z.array(aiSourceSchema).default([]),
  webSearchUsed: z.boolean().default(false),
  duplicateWineId: z.string().nullable().optional(),
  duplicateWineName: z.string().nullable().optional(),
});
export type AiRecognizeDraft = z.infer<typeof aiRecognizeDraftSchema>;
/** Единый контракт результата AI-заполнения: одинаково валидируется на сервере и клиенте. */
export const aiAutofillResultSchema = aiRecognizeDraftSchema;
export type AiAutofillResult = AiRecognizeDraft;

export const aiFoodPairingsResponseSchema = z.object({
  pairings: z.array(z.string().trim().min(1).max(120)).min(1).max(12),
});
export type AiFoodPairingsResponse = z.infer<typeof aiFoodPairingsResponseSchema>;

export const aiModelsRequestSchema = z.object({
  baseUrl: z.string().trim().url().max(500),
  apiKey: z.string().max(1000).optional(),
});
export type AiModelsRequest = z.infer<typeof aiModelsRequestSchema>;

export const aiAutofillQuerySchema = z.object({
  query: z.string().trim().min(1).max(500),
});
export type AiAutofillQuery = z.infer<typeof aiAutofillQuerySchema>;

export const PHOTO_KIND_LABELS: Record<PhotoKind, string> = {
  face: 'Лицо',
  back: 'Оборот',
  front_label: 'Этикетка спереди',
  back_label: 'Этикетка сзади',
  vintage: 'Фото винтажа',
};

export function normalizedName(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function formatDateOnly(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function addDaysToDateOnly(dateOnly: string, days: number): string {
  const [year, month, day] = dateOnly.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));
  return formatDateOnly(date);
}
