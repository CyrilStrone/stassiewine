import type {
  BottleStatus,
  Currency,
  DictionaryKind,
  HistoryEventType,
  Locale,
  PhotoKind,
  PrimaryColor,
  Sweetness,
  ThemeMode,
  ThemePreset,
  WineType,
} from '@stassiewine/contracts';

export interface User {
  id: string;
  email: string;
  role: 'admin' | 'user';
  isActive: boolean;
  locale: Locale;
  currency: Currency;
  gridColumns: number | null;
  compactList: boolean;
  theme: ThemeMode;
  primaryColor: PrimaryColor;
  themePreset: ThemePreset;
  remindersEnabled: boolean;
  notifyEmail: string | null;
  timezone: string;
  createdAt: string;
}

export interface Photo {
  id: string;
  wineId: string | null;
  vintageId: string | null;
  kind: PhotoKind;
  url: string;
  thumbUrl: string;
  createdAt: string;
}

export interface WineListItem {
  id: string;
  name: string;
  type: WineType;
  sweetness: Sweetness;
  volumeMl: number | null;
  countryCode: string | null;
  regionName: string | null;
  appellationName: string | null;
  note: string | null;
  createdAt: string;
  vintageCount: number;
  inStock: number;
  sealedCount: number;
  openedCount: number;
  avgRating: number | null;
  minYear: number | null;
  maxYear: number | null;
  nearestDrinkUntil: string | null;
  avgPrice: number | null;
  primaryPhotoUrl: string | null;
}

export interface Bottle {
  id: string;
  vintageId: string;
  wineId?: string;
  wineName?: string;
  year?: number;
  shelfId: string | null;
  shelfName: string | null;
  rowIndex: number | null;
  colIndex: number | null;
  cellLabel: string | null;
  purchasePrice: number | null;
  drinkUntil: string | null;
  sources: string[];
  sourceNote: string | null;
  effectivePrice: number | null;
  effectiveDrinkUntil: string | null;
  status: BottleStatus;
  openedAt: string | null;
  openReason: string | null;
  openedDrinkBy: string | null;
  consumedAt: string | null;
  deletedAt: string | null;
  createdAt: string;
}

export interface Vintage {
  id: string;
  wineId: string;
  year: number;
  abv: number | null;
  barcode: string | null;
  price: number | null;
  drinkUntil: string | null;
  rating: number | null;
  comment: string | null;
  tastingNotes: string | null;
  aiTastingNotes: string | null;
  avgPrice: number | null;
  inStock: number;
  sealedCount: number;
  openedCount: number;
  createdAt: string;
  photos: Photo[];
  bottles: Bottle[];
}

export interface FoodSuggestion {
  id: string;
  name: string;
}

export interface WineDetail extends WineListItem {
  regionId: string | null;
  appellationId: string | null;
  sourceNote: string | null;
  grapes: string[];
  foods: string[];
  attributes: string[];
  sources: string[];
  vineyards: string[];
  photos: Photo[];
  vintages: Vintage[];
  foodSuggestions: FoodSuggestion[];
}

export interface DictionaryItem {
  id: string;
  kind: DictionaryKind;
  name: string;
  countryCode: string | null;
  region: string | null;
  website: string | null;
  parentId: string | null;
  createdAt: string;
  wineCount?: number;
}

export interface Shelf {
  id: string;
  name: string;
  description: string | null;
  location: string | null;
  rows: number;
  cols: number;
  rowLabels: string[];
  colLabels: string[];
  transpose: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ShelfListItem extends Shelf {
  activeCount: number;
  sealedCount: number;
  openedCount: number;
  capacity: number;
}

export interface ShelfBottle {
  id: string;
  vintageId: string;
  wineId: string;
  wineName: string;
  wineType: WineType;
  wineSweetness: Sweetness;
  year: number;
  rating: number | null;
  status: BottleStatus;
  rowIndex: number | null;
  colIndex: number | null;
  purchasePrice: number | null;
  drinkUntil: string | null;
  effectiveDrinkUntil: string | null;
  sources: string[];
  sourceNote: string | null;
  openedAt: string | null;
  openReason: string | null;
  openedDrinkBy: string | null;
  photoUrl: string | null;
}

export interface ShelfDetail extends Shelf {
  bottles: ShelfBottle[];
}

export interface HistoryEvent {
  id: string;
  type: HistoryEventType;
  wineId: string | null;
  vintageId: string | null;
  bottleId: string | null;
  shelfId: string | null;
  wineName: string;
  vintageYear: number | null;
  shelfName: string | null;
  cellLabel: string | null;
  note: string | null;
  createdAt: string;
}

export interface Dashboard {
  today: string;
  wineCount: number;
  bottleCount: number;
  countries: number;
  totalStockValue: number;
  oldest: { year: number; wineId: string; wineName: string } | null;
  youngest: { year: number; wineId: string; wineName: string } | null;
  soon: Array<{
    bottleId: string;
    vintageId: string;
    wineId: string;
    wineName: string;
    year: number;
    drinkUntil: string;
    daysLeft: number;
    status: BottleStatus;
    shelfName: string | null;
    cellLabel: string | null;
  }>;
  opened: Array<{
    bottleId: string;
    vintageId: string;
    wineId: string;
    wineName: string;
    year: number;
    openedAt: string | null;
    openReason: string | null;
    drinkBy: string | null;
    overdue: boolean;
  }>;
  recent: HistoryEvent[];
}

export interface CountryStat {
  countryCode: string;
  wines: number;
  bottles: number;
  avgRating: number | null;
}

export interface BarcodeMatch {
  vintageId: string;
  wineId: string;
  wineName: string;
  wineType: WineType;
  wineSweetness: Sweetness;
  countryCode: string | null;
  year: number;
  barcode: string | null;
  price: number | null;
  rating: number | null;
  inStock: number;
  sealedCount: number;
  openedCount: number;
}

export interface AiSettings {
  configured: boolean;
  baseUrl: string;
  model: string;
  hasKey: boolean;
  saved: boolean;
  source: 'user' | 'environment' | null;
}
