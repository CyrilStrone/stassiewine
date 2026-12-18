import {
  type AiRecognizeDraft,
  aiAutofillResultSchema,
  type VintageInput,
  type WineInput,
} from '@stassiewine/contracts';
import type { InitialVintageFormValues } from '../components/WineForm';
import type { Vintage, WineDetail } from './types';

/** Единая точка проверки AI-черновика на клиенте: никакие поля не читаются из ответа без этой схемы. */
export function parseAiDraft(value: unknown): AiRecognizeDraft {
  return aiAutofillResultSchema.parse(value);
}

/** Значения для мастера создания вина из AI-черновика. */
export function draftToInitialWine(draft: AiRecognizeDraft): Partial<WineInput> {
  const wine = draft.wine;
  return {
    name: wine.name ?? '',
    type: wine.type ?? 'red',
    sweetness: wine.sweetness ?? 'dry',
    volumeMl: wine.volumeMl ?? 750,
    countryCode: wine.countryCode,
    region: wine.region ?? '',
    appellation: wine.appellation ?? '',
    grapes: wine.grapes,
    foods: wine.foods,
    attributes: wine.attributes,
    vineyards: wine.vineyards,
    note: wine.note ?? '',
  };
}

export function draftInitialVintage(draft: AiRecognizeDraft): InitialVintageFormValues | undefined {
  const vintage = draft.vintage;
  return {
    year: vintage.year ?? undefined,
    abv: vintage.abv ?? undefined,
    barcode: vintage.barcode ?? undefined,
    price: vintage.price ?? undefined,
    drinkUntil: vintage.drinkUntil,
    comment: vintage.comment ?? undefined,
    tastingNotes: vintage.tastingNotes ?? undefined,
    purchaseSource: draft.wine.boughtAt.length > 0 ? draft.wine.boughtAt.join(', ') : undefined,
    purchaseNote: draft.wine.sourceNote ?? undefined,
  };
}

/** Итоговый WineInput: поля AI перезаписывают существующие только если они заданы. */
export function draftToWineInput(draft: AiRecognizeDraft, existing: WineDetail): WineInput {
  const wine = draft.wine;
  return {
    name: wine.name ?? existing.name,
    type: wine.type ?? existing.type,
    sweetness: wine.sweetness ?? existing.sweetness,
    volumeMl: wine.volumeMl ?? existing.volumeMl,
    countryCode: wine.countryCode ?? existing.countryCode,
    region: wine.region ?? existing.regionName,
    appellation: wine.appellation ?? existing.appellationName,
    grapes: wine.grapes.length > 0 ? wine.grapes : existing.grapes,
    foods: wine.foods.length > 0 ? wine.foods : existing.foods,
    attributes: wine.attributes.length > 0 ? wine.attributes : existing.attributes,
    sources: existing.sources,
    vineyards: wine.vineyards.length > 0 ? wine.vineyards : existing.vineyards,
    sourceNote: existing.sourceNote,
    note: wine.note ?? existing.note,
  };
}

/** Итоговый VintageInput: если год совпал с существующим винтажом, пустые поля AI сохраняют старые значения. */
export function draftToVintageInput(draft: AiRecognizeDraft, existing: Vintage | null): VintageInput | null {
  const vintage = draft.vintage;
  const year = vintage.year ?? existing?.year ?? null;
  if (year == null) return null;
  return {
    year,
    abv: vintage.abv ?? existing?.abv ?? null,
    barcode: vintage.barcode ?? existing?.barcode ?? null,
    price: existing?.price ?? null,
    drinkUntil: vintage.drinkUntil ?? existing?.drinkUntil ?? null,
    rating: existing?.rating ?? null,
    comment: vintage.comment ?? existing?.comment ?? null,
    tastingNotes: vintage.tastingNotes ?? existing?.tastingNotes ?? null,
  };
}
