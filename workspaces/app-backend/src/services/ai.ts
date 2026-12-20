import {
  type AiRecognizeDraft,
  type AiSettingsInput,
  aiAutofillResultSchema,
  aiFoodPairingsResponseSchema,
  normalizedName,
  SWEETNESS_LEVELS,
  type Sweetness,
  WINE_TYPES,
  type WineType,
} from '@stassiewine/contracts';
import sharp from 'sharp';
import { decryptSecret, encryptSecret } from '../auth/password';
import { type Db, newId, nowIso } from '../db';
import type { AppEnv } from '../env';
import { AppError, badRequest, notFound } from '../errors';
import { ensureDictionary } from './dictionaries';
import { getUserRow } from './users';
import { getVintageContext, getWineContext, updateVintageAiNotes } from './wines';

interface AiConfig {
  baseUrl: string;
  model: string;
  apiKey: string;
}

interface AiSettingsRow {
  user_id: string;
  base_url: string;
  model: string;
  api_key_enc: string | null;
}

function resolveAiConfig(db: Db, env: AppEnv, userId: string): { config: AiConfig | null; saved: boolean } {
  const row = db.prepare('SELECT * FROM user_ai_settings WHERE user_id = ?').get(userId) as AiSettingsRow | undefined;
  const savedKey = row?.api_key_enc ? decryptSecret(row.api_key_enc, env.encryptionKey) : null;
  if (row?.base_url && row.model && savedKey) {
    return { config: { baseUrl: row.base_url.replace(/\/+$/, ''), model: row.model, apiKey: savedKey }, saved: true };
  }
  if (env.aiFallback.baseUrl && env.aiFallback.model && env.aiFallback.apiKey) {
    return {
      config: {
        baseUrl: env.aiFallback.baseUrl.replace(/\/+$/, ''),
        model: env.aiFallback.model,
        apiKey: env.aiFallback.apiKey,
      },
      saved: false,
    };
  }
  return { config: null, saved: Boolean(row) };
}

export function getAiSettingsView(db: Db, env: AppEnv, userId: string) {
  const row = db.prepare('SELECT * FROM user_ai_settings WHERE user_id = ?').get(userId) as AiSettingsRow | undefined;
  const { config, saved } = resolveAiConfig(db, env, userId);
  return {
    configured: Boolean(config),
    baseUrl: config?.baseUrl ?? row?.base_url ?? 'https://api.openai.com/v1',
    model: config?.model ?? row?.model ?? '',
    hasKey: Boolean(config?.apiKey),
    saved,
    source: config ? (saved ? 'user' : 'environment') : null,
  };
}

export function updateAiSettings(db: Db, env: AppEnv, userId: string, input: AiSettingsInput) {
  const existing = db.prepare('SELECT * FROM user_ai_settings WHERE user_id = ?').get(userId) as
    | AiSettingsRow
    | undefined;
  let apiKeyEnc = existing?.api_key_enc ?? null;
  if (input.apiKey !== undefined) {
    apiKeyEnc = input.apiKey.trim() ? encryptSecret(input.apiKey.trim(), env.encryptionKey) : null;
  }
  const now = nowIso();
  db.prepare(
    `INSERT INTO user_ai_settings (user_id, base_url, model, api_key_enc, updated_at) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET base_url = excluded.base_url, model = excluded.model, api_key_enc = excluded.api_key_enc, updated_at = excluded.updated_at`,
  ).run(userId, input.baseUrl.replace(/\/+$/, ''), input.model, apiKeyEnc, now);
  return getAiSettingsView(db, env, userId);
}

function requireAiConfig(db: Db, env: AppEnv, userId: string): AiConfig {
  const { config } = resolveAiConfig(db, env, userId);
  if (!config) {
    throw new AppError(
      400,
      'AI_NOT_CONFIGURED',
      'AI is not configured. Set the provider URL, model and API key in Settings.',
    );
  }
  return config;
}

export async function listAiModels(
  db: Db,
  env: AppEnv,
  userId: string,
  input: { baseUrl: string; apiKey?: string },
): Promise<{ models: string[] }> {
  const baseUrl = input.baseUrl.replace(/\/+$/, '');
  let apiKey = input.apiKey?.trim() ?? '';
  if (!apiKey) {
    const saved = resolveAiConfig(db, env, userId).config;
    apiKey = saved?.apiKey ?? '';
  }
  if (!apiKey) {
    throw new AppError(400, 'AI_NOT_CONFIGURED', 'Enter an API key first');
  }
  let response: Response;
  try {
    response = await fetch(`${baseUrl}/models`, {
      headers: { authorization: `Bearer ${apiKey}`, accept: 'application/json' },
      signal: AbortSignal.timeout(20_000),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Network error';
    throw new AppError(502, 'AI_PROVIDER_ERROR', `Could not reach the provider: ${message}`);
  }
  const text = await response.text();
  let body: any = null;
  try {
    body = JSON.parse(text);
  } catch {
    body = null;
  }
  if (!response.ok) {
    const providerMessage = body?.error?.message ?? body?.message ?? text.slice(0, 300) ?? 'Unknown error';
    throw new AppError(502, 'AI_PROVIDER_ERROR', `Provider error (${response.status}): ${providerMessage}`);
  }
  const rows: unknown[] = Array.isArray(body?.data) ? body.data : Array.isArray(body) ? body : [];
  const models = [
    ...new Set(
      rows
        .map((row) => {
          if (typeof row === 'string') return row;
          const id = (row as { id?: unknown } | null)?.id;
          return typeof id === 'string' ? id : null;
        })
        .filter((id): id is string => Boolean(id)),
    ),
  ].sort((a, b) => a.localeCompare(b));
  return { models };
}

interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string | Array<Record<string, unknown>>;
}

async function callProviderOnce(
  config: AiConfig,
  messages: ChatMessage[],
  json: boolean,
): Promise<{ status: number; body: any; text: string }> {
  const response = await fetch(`${config.baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${config.apiKey}`,
    },
    body: JSON.stringify({
      model: config.model,
      messages,
      temperature: json ? 0.2 : 0.6,
      ...(json ? { response_format: { type: 'json_object' } } : {}),
    }),
    signal: AbortSignal.timeout(90_000),
  });
  const text = await response.text();
  let body: any = null;
  try {
    body = JSON.parse(text);
  } catch {
    body = null;
  }
  return { status: response.status, body, text };
}

async function chatCompletion(config: AiConfig, messages: ChatMessage[], json: boolean): Promise<string> {
  let result: { status: number; body: any; text: string };
  try {
    result = await callProviderOnce(config, messages, json);
    if (result.status === 400 && json) {
      const message = JSON.stringify(result.body ?? result.text ?? '');
      if (/response_format|json_object/i.test(message)) {
        result = await callProviderOnce(config, messages, false);
      }
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Network error';
    throw new AppError(502, 'AI_PROVIDER_ERROR', `AI provider request failed: ${message}`);
  }
  if (result.status < 200 || result.status >= 300) {
    const providerMessage =
      result.body?.error?.message ?? result.body?.message ?? result.text?.slice(0, 300) ?? 'Unknown error';
    throw new AppError(502, 'AI_PROVIDER_ERROR', `AI provider error (${result.status}): ${providerMessage}`);
  }
  const content = result.body?.choices?.[0]?.message?.content;
  if (typeof content === 'string') return content.trim();
  if (Array.isArray(content)) {
    return content
      .map((part) => (typeof part === 'string' ? part : typeof part?.text === 'string' ? part.text : ''))
      .join('')
      .trim();
  }
  throw new AppError(502, 'AI_BAD_RESPONSE', 'AI provider returned an empty response');
}

function parseJsonLoose(text: string): unknown {
  const cleaned = text
    .replace(/^\s*```(?:json)?/i, '')
    .replace(/```\s*$/i, '')
    .trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const objectStart = cleaned.indexOf('{');
    const objectEnd = cleaned.lastIndexOf('}');
    if (objectStart >= 0 && objectEnd > objectStart) {
      try {
        return JSON.parse(cleaned.slice(objectStart, objectEnd + 1));
      } catch {
        // fall through
      }
    }
    const arrayStart = cleaned.indexOf('[');
    const arrayEnd = cleaned.lastIndexOf(']');
    if (arrayStart >= 0 && arrayEnd > arrayStart) {
      try {
        return JSON.parse(cleaned.slice(arrayStart, arrayEnd + 1));
      } catch {
        // fall through
      }
    }
    throw new AppError(502, 'AI_BAD_RESPONSE', 'AI provider did not return valid JSON');
  }
}

function localeOf(db: Db, userId: string): string {
  return getUserRow(db, userId).locale === 'en' ? 'English' : 'Russian';
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

function asText(value: unknown, max = 4000): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, max) : null;
}

function asNumber(value: unknown, min: number, max: number): number | null {
  if (value == null || value === '') return null;
  const parsed = typeof value === 'number' ? value : Number(String(value).replace(',', '.'));
  if (!Number.isFinite(parsed) || parsed < min || parsed > max) return null;
  return parsed;
}

function asStringList(value: unknown, maxItems = 30): string[] {
  if (!Array.isArray(value)) return [];
  const cleaned = value.map((item) => (typeof item === 'string' ? item.trim().slice(0, 120) : '')).filter(Boolean);
  return [...new Map(cleaned.map((item) => [item.toLowerCase(), item])).values()].slice(0, maxItems);
}

function asDateOnly(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(trimmed) ? trimmed : null;
}

const TYPE_ALIASES: Record<string, WineType> = {
  white: 'white',
  'white wine': 'white',
  белое: 'white',
  red: 'red',
  'red wine': 'red',
  красное: 'red',
  rose: 'rose',
  rosé: 'rose',
  розовое: 'rose',
  sparkling: 'sparkling',
  champagne: 'sparkling',
  игристое: 'sparkling',
  dessert: 'dessert',
  десертное: 'dessert',
  fortified: 'fortified',
  креплёное: 'fortified',
  крепленое: 'fortified',
  orange: 'orange',
  оранжевое: 'orange',
  federweisser: 'federweisser',
  федерайссер: 'federweisser',
  federweisser_rot: 'federweisser_rot',
  федерайротер: 'federweisser_rot',
};

const SWEETNESS_ALIASES: Record<string, Sweetness> = {
  dry: 'dry',
  сухое: 'dry',
  semi_dry: 'semi_dry',
  'semi-dry': 'semi_dry',
  semidry: 'semi_dry',
  полусухое: 'semi_dry',
  semi_sweet: 'semi_sweet',
  'semi-sweet': 'semi_sweet',
  semisweet: 'semi_sweet',
  полусладкое: 'semi_sweet',
  sweet: 'sweet',
  сладкое: 'sweet',
  feinherb: 'feinherb',
  фейнхерб: 'feinherb',
};

const COUNTRY_ALIASES: Record<string, string> = {
  france: 'FR',
  французия: 'FR',
  франция: 'FR',
  italy: 'IT',
  italia: 'IT',
  италия: 'IT',
  spain: 'ES',
  españa: 'ES',
  испания: 'ES',
  portugal: 'PT',
  португалия: 'PT',
  germany: 'DE',
  deutschland: 'DE',
  германия: 'DE',
  austria: 'AT',
  österreich: 'AT',
  австрия: 'AT',
  switzerland: 'CH',
  швейцария: 'CH',
  greece: 'GR',
  греция: 'GR',
  georgia: 'GE',
  грузия: 'GE',
  armenia: 'AM',
  армения: 'AM',
  moldova: 'MD',
  молдова: 'MD',
  russia: 'RU',
  россия: 'RU',
  usa: 'US',
  'united states': 'US',
  сша: 'US',
  chile: 'CL',
  чили: 'CL',
  argentina: 'AR',
  аргентина: 'AR',
  'south africa': 'ZA',
  юар: 'ZA',
  australia: 'AU',
  австралия: 'AU',
  'new zealand': 'NZ',
  'новая зеландия': 'NZ',
  hungary: 'HU',
  венгрия: 'HU',
  slovenia: 'SI',
  словения: 'SI',
  croatia: 'HR',
  хорватия: 'HR',
  romania: 'RO',
  румыния: 'RO',
  bulgaria: 'BG',
  болгария: 'BG',
  israel: 'IL',
  израиль: 'IL',
  lebanon: 'LB',
  ливан: 'LB',
  china: 'CN',
  китай: 'CN',
  japan: 'JP',
  япония: 'JP',
  ukraine: 'UA',
  украина: 'UA',
};

function normalizeEnum<T extends string>(value: unknown, allowed: readonly T[], aliases: Record<string, T>): T | null {
  if (typeof value !== 'string') return null;
  const normalized = value.trim().toLowerCase();
  if ((allowed as readonly string[]).includes(normalized)) return normalized as T;
  return aliases[normalized] ?? null;
}

function normalizeCountry(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (/^[A-Za-z]{2}$/.test(trimmed)) return trimmed.toUpperCase();
  return COUNTRY_ALIASES[trimmed.toLowerCase()] ?? null;
}

/* -------------------------------------------------------------------------- */
/* Web research: free search (DuckDuckGo HTML) + page excerpts, Wikipedia fallback */
/* -------------------------------------------------------------------------- */

interface WebResult {
  title: string;
  url: string;
  snippet: string;
  content: string;
}

function decodeHtml(value: string): string {
  return value
    .replaceAll('&amp;', '&')
    .replaceAll('&quot;', '"')
    .replaceAll('&#39;', "'")
    .replaceAll('&#x27;', "'")
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&nbsp;', ' ')
    .replaceAll(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)))
    .replaceAll(/&#x([0-9a-f]+);/gi, (_, code: string) => String.fromCodePoint(Number.parseInt(code, 16)));
}

function stripHtml(html: string): string {
  return decodeHtml(
    html
      .replace(/<script\b[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style\b[\s\S]*?<\/style>/gi, ' ')
      .replace(/<noscript\b[\s\S]*?<\/noscript>/gi, ' ')
      .replace(/<[^>]+>/g, ' '),
  )
    .replace(/\s+/g, ' ')
    .trim();
}

function isSafePublicUrl(raw: string): string | null {
  try {
    const url = new URL(raw);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    const host = url.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host.endsWith('.local') ||
      /^127\./.test(host) ||
      /^10\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^169\.254\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host)
    ) {
      return null;
    }
    return url.href;
  } catch {
    return null;
  }
}

function normalizeDuckDuckGoUrl(raw: string): string | null {
  let url = decodeHtml(raw);
  if (url.startsWith('//')) url = `https:${url}`;
  if (url.startsWith('/')) url = `https://duckduckgo.com${url}`;
  try {
    const parsed = new URL(url);
    if (parsed.hostname.endsWith('duckduckgo.com') && parsed.searchParams.get('uddg')) {
      return isSafePublicUrl(parsed.searchParams.get('uddg') ?? '');
    }
  } catch {
    return null;
  }
  return isSafePublicUrl(url);
}

interface FetchedText {
  ok: boolean;
  status: number;
  headers: Headers;
  text: string;
}

async function fetchText(url: string, timeoutMs = 12_000, maxBytes = 350_000): Promise<FetchedText> {
  const response = await fetch(url, {
    redirect: 'follow',
    headers: {
      'user-agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36',
      accept: 'text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.5',
    },
    signal: AbortSignal.timeout(timeoutMs),
  });
  const text = await response.text();
  return { ok: response.ok, status: response.status, headers: response.headers, text: text.slice(0, maxBytes) };
}

async function searchDuckDuckGo(query: string): Promise<WebResult[]> {
  const url = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`;
  const page = await fetchText(url, 10_000, 500_000);
  if (!page.ok) return [];
  const html = page.text;
  const results: WebResult[] = [];
  const anchorRegex = /<a\b([^>]*)>([\s\S]*?)<\/a>/gi;
  let match: RegExpExecArray | null = anchorRegex.exec(html);
  while (match && results.length < 8) {
    const attrs = match[1];
    if (/class="[^"]*result__a/.test(attrs)) {
      const href = /href="([^"]+)"/.exec(attrs)?.[1] ?? '';
      const target = normalizeDuckDuckGoUrl(href);
      const title = stripHtml(match[2]);
      if (target && title) results.push({ title: title.slice(0, 250), url: target, snippet: '', content: '' });
    }
    match = anchorRegex.exec(html);
  }
  const snippetRegex = /<(?:a|div|span)\b[^>]*class="[^"]*result__snippet[^"]*"[^>]*>([\s\S]*?)<\/(?:a|div|span)>/gi;
  let snippetMatch: RegExpExecArray | null = snippetRegex.exec(html);
  let index = 0;
  while (snippetMatch && index < results.length) {
    results[index].snippet = stripHtml(snippetMatch[1]).slice(0, 350);
    index += 1;
    snippetMatch = snippetRegex.exec(html);
  }
  return results;
}

async function searchWikipedia(query: string, language: 'ru' | 'en'): Promise<WebResult[]> {
  const params = new URLSearchParams({
    action: 'query',
    generator: 'search',
    gsrsearch: query,
    gsrlimit: '4',
    prop: 'extracts|info',
    exintro: '1',
    explaintext: '1',
    inprop: 'url',
    format: 'json',
    origin: '*',
  });
  const page = await fetchText(`https://${language}.wikipedia.org/w/api.php?${params.toString()}`, 10_000, 500_000);
  if (!page.ok) return [];
  const data = JSON.parse(page.text) as any;
  const pages = Object.values(data?.query?.pages ?? {}) as Array<Record<string, any>>;
  return pages
    .sort((a, b) => (a.index ?? 0) - (b.index ?? 0))
    .map((page) => {
      const extract = typeof page.extract === 'string' ? page.extract.replace(/\s+/g, ' ').trim() : '';
      return {
        title: String(page.title ?? 'Wikipedia'),
        url: String(
          page.fullurl ?? `https://${language}.wikipedia.org/wiki/${encodeURIComponent(String(page.title ?? ''))}`,
        ),
        snippet: extract.slice(0, 350),
        content: extract.slice(0, 4000),
      };
    })
    .filter((item) => item.url);
}

async function fetchPageExcerpt(url: string): Promise<string> {
  try {
    const page = await fetchText(url, 10_000, 400_000);
    if (!page.ok) return '';
    const type = page.headers.get('content-type') ?? '';
    if (!/text\/html|text\/plain|application\/xhtml\+xml/i.test(type)) return '';
    return stripHtml(page.text).slice(0, 3500);
  } catch {
    return '';
  }
}

async function webResearch(query: string, locale: string): Promise<{ results: WebResult[]; context: string }> {
  let results: WebResult[] = [];
  try {
    results = await searchDuckDuckGo(query);
  } catch {
    results = [];
  }
  if (results.length === 0) {
    try {
      results = await searchWikipedia(query, locale === 'en' ? 'en' : 'ru');
    } catch {
      results = [];
    }
  }
  if (results.length === 0) {
    try {
      const other = locale === 'en' ? 'ru' : 'en';
      results = await searchWikipedia(query, other);
    } catch {
      results = [];
    }
  }
  const top = results.slice(0, 4);
  await Promise.all(
    top.slice(0, 3).map(async (result) => {
      if (!result.content) result.content = await fetchPageExcerpt(result.url);
    }),
  );
  const context = top
    .map((result, index) => {
      const parts = [`[${index + 1}] ${result.title} — ${result.url}`];
      if (result.snippet) parts.push(`Snippet: ${result.snippet}`);
      if (result.content) parts.push(`Excerpt: ${result.content}`);
      return parts.join('\n');
    })
    .join('\n\n')
    .slice(0, 14_000);
  return { results: top, context };
}

/* -------------------------------------------------------------------------- */
/* AI autofill: text query and/or label photos + web research -> validated draft */
/* -------------------------------------------------------------------------- */

interface LabelDraft {
  name: string | null;
  type: WineType | null;
  sweetness: Sweetness | null;
  volumeMl: number | null;
  countryCode: string | null;
  region: string | null;
  appellation: string | null;
  grapes: string[];
  abv: number | null;
  year: number | null;
  barcode: string | null;
  note: string | null;
}

const EMPTY_LABEL: LabelDraft = {
  name: null,
  type: null,
  sweetness: null,
  volumeMl: null,
  countryCode: null,
  region: null,
  appellation: null,
  grapes: [],
  abv: null,
  year: null,
  barcode: null,
  note: null,
};

function normalizeLabelDraft(raw: unknown): LabelDraft {
  const data = asRecord(raw);
  return {
    name: asText(data.name, 200),
    type: normalizeEnum(data.type, WINE_TYPES, TYPE_ALIASES),
    sweetness: normalizeEnum(data.sweetness, SWEETNESS_LEVELS, SWEETNESS_ALIASES),
    volumeMl: asNumber(data.volumeMl, 50, 60_000),
    countryCode: normalizeCountry(data.countryCode),
    region: asText(data.region, 200),
    appellation: asText(data.appellation, 200),
    grapes: asStringList(data.grapes),
    abv: asNumber(data.abv, 0, 100),
    year: asNumber(data.year, 1700, 2200) != null ? Math.round(asNumber(data.year, 1700, 2200)!) : null,
    barcode: asText(data.barcode, 100),
    note: asText(data.note, 2000),
  };
}

const ALLOWED_TYPES_TEXT = WINE_TYPES.join(' | ');
const ALLOWED_SWEETNESS_TEXT = SWEETNESS_LEVELS.join(' | ');

function finalSystemPrompt(locale: string): string {
  return `You are an expert wine researcher and sommelier. Build a complete, accurate wine record using:
1) the user's text query and/or label photo data;
2) the provided web search results and page excerpts.

Rules:
- Prefer facts from the provided web results and label data. Never invent a region, appellation, grape, vineyard or vintage.
- If the label and web results conflict, trust the label photo for the label data and web results for the detailed classification.
- If a value is unknown, use null (or [] for arrays) and list the key in missingFields.
- countryCode must be a 2-letter ISO 3166-1 alpha-2 code (FR, IT, ES, DE, PT, GE, RU, US, ...).
- type must be exactly one of: ${ALLOWED_TYPES_TEXT}.
- sweetness must be exactly one of: ${ALLOWED_SWEETNESS_TEXT}.
- volumeMl is milliliters (e.g. 750). abv is percent alcohol (e.g. 13.5).
- grapes, foods (food pairings), attributes (e.g. "organic", "old vines", "oak-aged" in ${locale}), vineyards are short string arrays in ${locale}.
- boughtAt: only actual shops/stores if explicitly present in the query; otherwise [].
- price: only if a price was explicitly found in the provided results and convert it only if unambiguous; otherwise null.
- drinkUntil: only if the web results give a clear drinking window end date (YYYY-MM-DD), otherwise null.
- note: 1-3 sentences in ${locale} summarizing the wine.
- vintage fields apply to the specific year from the query/label/results; if no year is known, vintage fields are null.
- usedSources: only URLs copied exactly from the provided web results that you actually used.

Return ONLY this JSON object:
{"wine":{"name":string|null,"type":string|null,"sweetness":string|null,"volumeMl":number|null,"countryCode":string|null,"region":string|null,"appellation":string|null,"grapes":string[],"foods":string[],"attributes":string[],"vineyards":string[],"boughtAt":string[],"sourceNote":string|null,"note":string|null},
 "vintage":{"year":number|null,"abv":number|null,"barcode":string|null,"price":number|null,"drinkUntil":string|null,"comment":string|null,"tastingNotes":string|null},
 "missingFields":string[],
 "usedSources":string[]}`;
}

function computeMissingFields(draft: {
  wine: {
    name: string | null;
    type: WineType | null;
    sweetness: Sweetness | null;
    volumeMl: number | null;
    countryCode: string | null;
  };
  vintage: { year: number | null; abv: number | null };
  missingFields: string[];
}): string[] {
  const missing = new Set(draft.missingFields);
  if (!draft.wine.name) missing.add('name');
  if (!draft.wine.type) missing.add('type');
  if (!draft.wine.sweetness) missing.add('sweetness');
  if (!draft.wine.volumeMl) missing.add('volumeMl');
  if (!draft.wine.countryCode) missing.add('countryCode');
  if (!draft.vintage.year) missing.add('year');
  if (draft.vintage.abv == null) missing.add('abv');
  return [...missing];
}

function findDuplicate(
  db: Db,
  userId: string,
  name: string | null,
  barcode: string | null,
): { id: string; name: string } | null {
  if (barcode) {
    const byBarcode = db
      .prepare(
        `SELECT w.id, w.name
         FROM vintages v
         JOIN wines w ON w.id = v.wine_id
         WHERE v.user_id = ? AND v.barcode = ? AND v.deleted_at IS NULL AND w.deleted_at IS NULL
         LIMIT 1`,
      )
      .get(userId, barcode) as { id: string; name: string } | undefined;
    if (byBarcode) return byBarcode;
  }
  if (!name) return null;
  const target = normalizedName(name);
  if (!target) return null;
  const wines = db.prepare('SELECT id, name FROM wines WHERE user_id = ? AND deleted_at IS NULL').all(userId) as Array<{
    id: string;
    name: string;
  }>;
  return (
    wines.find((wine) => normalizedName(wine.name) === target) ??
    wines.find((wine) => {
      const candidate = normalizedName(wine.name);
      return candidate.length >= 4 && (candidate.includes(target) || target.includes(candidate));
    }) ??
    null
  );
}

export async function autofillWine(
  db: Db,
  env: AppEnv,
  userId: string,
  input: { query?: string; files: Array<{ buffer: Buffer; mime: string }> },
): Promise<AiRecognizeDraft> {
  const query = input.query?.trim().slice(0, 500) ?? '';
  if (!query && input.files.length === 0) throw badRequest('Enter a wine name or upload at least one photo');
  if (input.files.length > 4) throw badRequest('At most 4 photos are supported');
  const config = requireAiConfig(db, env, userId);
  const locale = localeOf(db, userId);

  let label = EMPTY_LABEL;
  if (input.files.length > 0) {
    const imageParts: Array<Record<string, unknown>> = [];
    for (const file of input.files) {
      try {
        const jpeg = await sharp(file.buffer)
          .rotate()
          .resize({ width: 1200, height: 1200, fit: 'inside', withoutEnlargement: true })
          .jpeg({ quality: 80 })
          .toBuffer();
        imageParts.push({ type: 'image_url', image_url: { url: `data:image/jpeg;base64,${jpeg.toString('base64')}` } });
      } catch {
        throw badRequest('Unsupported or corrupted image');
      }
    }
    const labelSystem = `You read wine bottle labels. Return ONLY a JSON object with what is actually visible on the label(s), null for anything not visible:
{"name":string|null,"type":string|null,"sweetness":string|null,"volumeMl":number|null,"countryCode":string|null,"region":string|null,"appellation":string|null,"grapes":string[],"abv":number|null,"year":number|null,"barcode":string|null,"note":string|null}
type must be one of: ${ALLOWED_TYPES_TEXT}. sweetness must be one of: ${ALLOWED_SWEETNESS_TEXT}. countryCode is ISO 3166-1 alpha-2. year is the vintage year from the label. abv is percent alcohol. note is a short description of the label in ${locale}. Do not invent data that is not on the label.`;
    const labelText = await chatCompletion(
      config,
      [
        { role: 'system', content: labelSystem },
        {
          role: 'user',
          content: [
            { type: 'text', text: `Read the label(s). User query: ${query || '(none)'}. Return JSON only.` },
            ...imageParts,
          ],
        },
      ],
      true,
    );
    try {
      label = normalizeLabelDraft(parseJsonLoose(labelText));
    } catch {
      label = EMPTY_LABEL;
    }
  }

  const searchQuery = query || [label.name, label.year].filter(Boolean).join(' ') || label.name || '';
  let research: { results: WebResult[]; context: string } = { results: [], context: '' };
  if (searchQuery) {
    research = await webResearch(searchQuery, locale);
  }

  const userPromptParts = [
    `Answer language for free-text fields: ${locale}.`,
    `User query: ${query || '(none)'}`,
    `Label data (from photos, may be empty): ${JSON.stringify(label)}`,
    research.context
      ? `Web search results for "${searchQuery}":\n${research.context}`
      : 'No web search results were available. Use the label data and your wine knowledge; leave uncertain fields null and list them in missingFields.',
    'Return the JSON object only.',
  ];
  const finalText = await chatCompletion(
    config,
    [
      { role: 'system', content: finalSystemPrompt(locale) },
      { role: 'user', content: userPromptParts.join('\n\n') },
    ],
    true,
  );
  const parsed = asRecord(parseJsonLoose(finalText));
  const wineRaw = asRecord(parsed.wine);
  const vintageRaw = asRecord(parsed.vintage);
  const allowedUrls = new Map(research.results.map((result) => [result.url, result.title]));
  const usedSources = asStringList(parsed.usedSources, 8)
    .map((url) => url.trim())
    .filter((url) => allowedUrls.has(url))
    .map((url) => ({ title: allowedUrls.get(url) ?? url, url }));
  const webSources =
    usedSources.length > 0
      ? usedSources
      : research.results.slice(0, 3).map((result) => ({ title: result.title, url: result.url }));

  const yearRaw = asNumber(vintageRaw.year, 1700, 2200);
  const draft = {
    wine: {
      name: asText(wineRaw.name, 200) ?? label.name,
      type: normalizeEnum(wineRaw.type, WINE_TYPES, TYPE_ALIASES) ?? label.type,
      sweetness: normalizeEnum(wineRaw.sweetness, SWEETNESS_LEVELS, SWEETNESS_ALIASES) ?? label.sweetness,
      volumeMl: asNumber(wineRaw.volumeMl, 50, 60_000) ?? label.volumeMl ?? 750,
      countryCode: normalizeCountry(wineRaw.countryCode) ?? label.countryCode,
      region: asText(wineRaw.region, 200) ?? label.region,
      appellation: asText(wineRaw.appellation, 200) ?? label.appellation,
      grapes: asStringList(wineRaw.grapes).length > 0 ? asStringList(wineRaw.grapes) : label.grapes,
      foods: asStringList(wineRaw.foods),
      attributes: asStringList(wineRaw.attributes),
      vineyards: asStringList(wineRaw.vineyards),
      boughtAt: asStringList(wineRaw.boughtAt),
      sourceNote: asText(wineRaw.sourceNote, 1000),
      note: asText(wineRaw.note, 3000) ?? label.note,
    },
    vintage: {
      year: yearRaw != null ? Math.round(yearRaw) : label.year,
      abv: asNumber(vintageRaw.abv, 0, 100) ?? label.abv,
      barcode: asText(vintageRaw.barcode, 100) ?? label.barcode,
      price: asNumber(vintageRaw.price, 0, 100_000_000),
      drinkUntil: asDateOnly(vintageRaw.drinkUntil),
      comment: asText(vintageRaw.comment, 2000),
      tastingNotes: asText(vintageRaw.tastingNotes, 4000),
    },
    missingFields: asStringList(parsed.missingFields, 20),
  };
  const missingFields = computeMissingFields(draft);
  const duplicate = findDuplicate(db, userId, draft.wine.name, draft.vintage.barcode);
  // Единый контракт AI-заполнения: наружу уходит только провалидированный и нормализованный объект.
  const parsedDraft = aiAutofillResultSchema.safeParse({
    ...draft,
    missingFields,
    webSources,
    webSearchUsed: research.results.length > 0,
    duplicateWineId: duplicate?.id ?? null,
    duplicateWineName: duplicate?.name ?? null,
  });
  if (!parsedDraft.success) {
    throw new AppError(
      502,
      'AI_BAD_RESPONSE',
      'AI autofill result does not match the contract',
      parsedDraft.error.issues,
    );
  }
  return parsedDraft.data;
}

export async function recognizeWinePhoto(
  db: Db,
  env: AppEnv,
  userId: string,
  files: Array<{ buffer: Buffer; mime: string }>,
) {
  return autofillWine(db, env, userId, { files });
}

export async function generateTastingNotes(db: Db, env: AppEnv, userId: string, vintageId: string) {
  const config = requireAiConfig(db, env, userId);
  const context = getVintageContext(db, userId, vintageId);
  const prompt = `Write concise professional tasting notes (2-4 sentences, no bullet points, no heading) for this wine in ${localeOf(db, userId)}:
Wine: ${context.wine_name}
Type: ${context.wine_type}, sweetness: ${context.wine_sweetness}
Vintage: ${context.year}
Country: ${context.country_code ?? 'unknown'}, Region: ${context.region_name ?? 'unknown'}
Grapes: ${context.grapes.join(', ') || 'unknown'}
ABV: ${context.abv ?? 'unknown'}
Rating: ${context.rating ?? 'not rated'}/10
Comment: ${context.comment ?? 'none'}
Existing tasting notes: ${context.tasting_notes ?? 'none'}
Return plain text only.`;
  const text = await chatCompletion(
    config,
    [
      { role: 'system', content: 'You are an experienced sommelier. Return plain text, never JSON or markdown.' },
      { role: 'user', content: prompt },
    ],
    false,
  );
  if (!text) throw new AppError(502, 'AI_BAD_RESPONSE', 'AI returned empty tasting notes');
  updateVintageAiNotes(db, userId, vintageId, text);
  return { aiTastingNotes: text };
}

export async function suggestFoodPairings(db: Db, env: AppEnv, userId: string, wineId: string) {
  const config = requireAiConfig(db, env, userId);
  const context = getWineContext(db, userId, wineId);
  const prompt = `Suggest 3-6 short food pairings for this wine in ${localeOf(db, userId)} (each 1-4 words):
Name: ${context.name}
Type: ${context.type}, sweetness: ${context.sweetness}
Country: ${context.country ?? 'unknown'}, Region: ${context.region ?? 'unknown'}
Grapes: ${context.grapes.join(', ') || 'unknown'}
Existing pairings: ${context.foods.join(', ') || 'none'}
Return ONLY JSON: {"pairings":["...","..."]}`;
  const content = await chatCompletion(
    config,
    [
      { role: 'system', content: 'You are a food and wine pairing expert. Return only the requested JSON object.' },
      { role: 'user', content: prompt },
    ],
    true,
  );
  const validated = aiFoodPairingsResponseSchema.safeParse(parseJsonLoose(content));
  if (!validated.success) {
    throw new AppError(502, 'AI_BAD_RESPONSE', 'AI returned no food pairings', validated.error.issues);
  }
  const pairings = [...new Set(validated.data.pairings)].slice(0, 8);
  const now = nowIso();
  db.transaction(() => {
    db.prepare('DELETE FROM wine_food_suggestions WHERE wine_id = ? AND user_id = ?').run(wineId, userId);
    const insert = db.prepare(
      'INSERT INTO wine_food_suggestions (id, wine_id, user_id, name, created_at) VALUES (?, ?, ?, ?, ?)',
    );
    for (const name of [...new Set(pairings)]) insert.run(newId(), wineId, userId, name, now);
  })();
  return db
    .prepare('SELECT id, name FROM wine_food_suggestions WHERE wine_id = ? AND user_id = ? ORDER BY created_at')
    .all(wineId, userId) as Array<{ id: string; name: string }>;
}

export function deleteFoodSuggestion(db: Db, userId: string, suggestionId: string) {
  const row = db
    .prepare('SELECT id, wine_id FROM wine_food_suggestions WHERE id = ? AND user_id = ?')
    .get(suggestionId, userId) as { id: string; wine_id: string } | undefined;
  if (!row) throw notFound('Suggestion not found');
  db.prepare('DELETE FROM wine_food_suggestions WHERE id = ? AND user_id = ?').run(suggestionId, userId);
  return { id: suggestionId, wineId: row.wine_id };
}

export function acceptFoodSuggestion(db: Db, userId: string, suggestionId: string) {
  const row = db
    .prepare('SELECT id, wine_id, name FROM wine_food_suggestions WHERE id = ? AND user_id = ?')
    .get(suggestionId, userId) as { id: string; wine_id: string; name: string } | undefined;
  if (!row) throw notFound('Suggestion not found');
  const dictionary = ensureDictionary(db, userId, 'food', row.name);
  db.transaction(() => {
    db.prepare('INSERT OR IGNORE INTO wine_dictionary_links (wine_id, dictionary_id) VALUES (?, ?)').run(
      row.wine_id,
      dictionary.id,
    );
    db.prepare('DELETE FROM wine_food_suggestions WHERE id = ? AND user_id = ?').run(suggestionId, userId);
  })();
  return { id: suggestionId, wineId: row.wine_id, name: row.name };
}
