import { readFile } from 'node:fs/promises';

// Правило взято из forever-wedding: тексты интерфейса живут только в файлах локалей,
// эталон — en.json; в каждой локали должен быть тот же набор ключей и непустые значения.
const localesDirectory = new URL('../workspaces/app-frontend/src/locales/', import.meta.url);
const referenceLocale = 'en';
const locales = ['en', 'ru'];

function flatten(value, prefix = '') {
  if (value === null || typeof value !== 'object') return { [prefix]: value };
  return Object.entries(value).flatMap(([key, child]) => {
    const next = prefix ? `${prefix}.${key}` : key;
    return child !== null && typeof child === 'object' && !Array.isArray(child)
      ? Object.entries(flatten(child, next)).map(([k, v]) => [k, v])
      : [[next, child]];
  });
}

async function snapshot(locale) {
  const raw = JSON.parse(await readFile(new URL(`${locale}.json`, localesDirectory), 'utf8'));
  return Object.fromEntries(flatten(raw));
}

const reference = await snapshot(referenceLocale);
const referenceKeys = Object.keys(reference).sort();

for (const locale of locales) {
  const data = await snapshot(locale);
  const keys = Object.keys(data).sort();
  const missing = referenceKeys.filter((key) => !(key in data));
  const extra = keys.filter((key) => !(key in reference));
  const empty = Object.entries(data)
    .filter(([, value]) => typeof value !== 'string' || value.trim() === '')
    .map(([key]) => key);
  const problems = [
    missing.length ? `missing: ${missing.join(', ')}` : '',
    extra.length ? `extra: ${extra.join(', ')}` : '',
    empty.length ? `empty/non-string: ${empty.join(', ')}` : '',
  ].filter(Boolean);
  if (problems.length > 0) {
    throw new Error(`${locale}: ${problems.join('; ')}`);
  }
}

console.log(`locales check passed: ${locales.length} locales, ${referenceKeys.length} messages.`);
