export interface CountryInfo {
  code: string;
  ru: string;
  en: string;
  lat: number;
  lon: number;
}

export const COUNTRIES: CountryInfo[] = [
  { code: 'FR', ru: 'Франция', en: 'France', lat: 46.6, lon: 2.2 },
  { code: 'IT', ru: 'Италия', en: 'Italy', lat: 42.8, lon: 12.5 },
  { code: 'ES', ru: 'Испания', en: 'Spain', lat: 40.2, lon: -3.7 },
  { code: 'PT', ru: 'Португалия', en: 'Portugal', lat: 39.5, lon: -8.0 },
  { code: 'DE', ru: 'Германия', en: 'Germany', lat: 51.1, lon: 10.4 },
  { code: 'AT', ru: 'Австрия', en: 'Austria', lat: 47.6, lon: 14.1 },
  { code: 'CH', ru: 'Швейцария', en: 'Switzerland', lat: 46.8, lon: 8.2 },
  { code: 'GR', ru: 'Греция', en: 'Greece', lat: 39.1, lon: 22.0 },
  { code: 'GE', ru: 'Грузия', en: 'Georgia', lat: 42.3, lon: 43.4 },
  { code: 'AM', ru: 'Армения', en: 'Armenia', lat: 40.1, lon: 45.0 },
  { code: 'MD', ru: 'Молдова', en: 'Moldova', lat: 47.2, lon: 28.5 },
  { code: 'UA', ru: 'Украина', en: 'Ukraine', lat: 48.5, lon: 31.2 },
  { code: 'RU', ru: 'Россия', en: 'Russia', lat: 55.8, lon: 38.0 },
  { code: 'US', ru: 'США', en: 'United States', lat: 39.5, lon: -98.5 },
  { code: 'CA', ru: 'Канада', en: 'Canada', lat: 56.1, lon: -106.3 },
  { code: 'MX', ru: 'Мексика', en: 'Mexico', lat: 23.6, lon: -102.5 },
  { code: 'AR', ru: 'Аргентина', en: 'Argentina', lat: -34.5, lon: -65.0 },
  { code: 'CL', ru: 'Чили', en: 'Chile', lat: -33.5, lon: -70.7 },
  { code: 'BR', ru: 'Бразилия', en: 'Brazil', lat: -12.0, lon: -50.0 },
  { code: 'UY', ru: 'Уругвай', en: 'Uruguay', lat: -32.8, lon: -56.0 },
  { code: 'ZA', ru: 'ЮАР', en: 'South Africa', lat: -30.6, lon: 24.0 },
  { code: 'AU', ru: 'Австралия', en: 'Australia', lat: -25.3, lon: 134.5 },
  { code: 'NZ', ru: 'Новая Зеландия', en: 'New Zealand', lat: -41.5, lon: 172.8 },
  { code: 'CN', ru: 'Китай', en: 'China', lat: 35.0, lon: 104.0 },
  { code: 'JP', ru: 'Япония', en: 'Japan', lat: 36.2, lon: 138.3 },
  { code: 'KR', ru: 'Южная Корея', en: 'South Korea', lat: 36.5, lon: 127.9 },
  { code: 'IN', ru: 'Индия', en: 'India', lat: 22.0, lon: 79.0 },
  { code: 'TR', ru: 'Турция', en: 'Turkey', lat: 39.0, lon: 35.2 },
  { code: 'IL', ru: 'Израиль', en: 'Israel', lat: 31.4, lon: 35.0 },
  { code: 'LB', ru: 'Ливан', en: 'Lebanon', lat: 33.9, lon: 35.9 },
  { code: 'JO', ru: 'Иордания', en: 'Jordan', lat: 31.2, lon: 36.6 },
  { code: 'CY', ru: 'Кипр', en: 'Cyprus', lat: 35.1, lon: 33.2 },
  { code: 'MT', ru: 'Мальта', en: 'Malta', lat: 35.9, lon: 14.4 },
  { code: 'HR', ru: 'Хорватия', en: 'Croatia', lat: 45.1, lon: 15.2 },
  { code: 'SI', ru: 'Словения', en: 'Slovenia', lat: 46.1, lon: 14.8 },
  { code: 'HU', ru: 'Венгрия', en: 'Hungary', lat: 47.2, lon: 19.5 },
  { code: 'SK', ru: 'Словакия', en: 'Slovakia', lat: 48.7, lon: 19.7 },
  { code: 'CZ', ru: 'Чехия', en: 'Czechia', lat: 49.8, lon: 15.5 },
  { code: 'PL', ru: 'Польша', en: 'Poland', lat: 51.9, lon: 19.1 },
  { code: 'RO', ru: 'Румыния', en: 'Romania', lat: 45.9, lon: 25.0 },
  { code: 'BG', ru: 'Болгария', en: 'Bulgaria', lat: 42.7, lon: 25.5 },
  { code: 'RS', ru: 'Сербия', en: 'Serbia', lat: 44.0, lon: 21.0 },
  { code: 'MK', ru: 'Северная Македония', en: 'North Macedonia', lat: 41.6, lon: 21.7 },
  { code: 'AL', ru: 'Албания', en: 'Albania', lat: 41.2, lon: 20.2 },
  { code: 'ME', ru: 'Черногория', en: 'Montenegro', lat: 42.8, lon: 19.3 },
  { code: 'BA', ru: 'Босния и Герцеговина', en: 'Bosnia and Herzegovina', lat: 43.9, lon: 17.7 },
  { code: 'GB', ru: 'Великобритания', en: 'United Kingdom', lat: 54.0, lon: -2.5 },
  { code: 'IE', ru: 'Ирландия', en: 'Ireland', lat: 53.2, lon: -8.0 },
  { code: 'NL', ru: 'Нидерланды', en: 'Netherlands', lat: 52.2, lon: 5.5 },
  { code: 'BE', ru: 'Бельгия', en: 'Belgium', lat: 50.6, lon: 4.6 },
  { code: 'LU', ru: 'Люксембург', en: 'Luxembourg', lat: 49.8, lon: 6.1 },
  { code: 'SE', ru: 'Швеция', en: 'Sweden', lat: 60.0, lon: 15.0 },
  { code: 'DK', ru: 'Дания', en: 'Denmark', lat: 56.0, lon: 9.5 },
  { code: 'NO', ru: 'Норвегия', en: 'Norway', lat: 61.0, lon: 9.0 },
  { code: 'MA', ru: 'Марокко', en: 'Morocco', lat: 31.8, lon: -7.1 },
  { code: 'DZ', ru: 'Алжир', en: 'Algeria', lat: 28.0, lon: 2.6 },
  { code: 'TN', ru: 'Тунис', en: 'Tunisia', lat: 34.0, lon: 9.5 },
  { code: 'EG', ru: 'Египет', en: 'Egypt', lat: 26.8, lon: 30.8 },
  { code: 'TH', ru: 'Таиланд', en: 'Thailand', lat: 15.0, lon: 101.0 },
  { code: 'VN', ru: 'Вьетнам', en: 'Vietnam', lat: 16.0, lon: 107.8 },
  { code: 'ID', ru: 'Индонезия', en: 'Indonesia', lat: -2.5, lon: 118.0 },
  { code: 'KZ', ru: 'Казахстан', en: 'Kazakhstan', lat: 48.0, lon: 67.0 },
  { code: 'UZ', ru: 'Узбекистан', en: 'Uzbekistan', lat: 41.4, lon: 64.6 },
  { code: 'AZ', ru: 'Азербайджан', en: 'Azerbaijan', lat: 40.3, lon: 47.9 },
  { code: 'BY', ru: 'Беларусь', en: 'Belarus', lat: 53.7, lon: 27.9 },
  { code: 'PE', ru: 'Перу', en: 'Peru', lat: -9.2, lon: -75.0 },
  { code: 'BO', ru: 'Боливия', en: 'Bolivia', lat: -16.3, lon: -64.7 },
  { code: 'PY', ru: 'Парагвай', en: 'Paraguay', lat: -23.4, lon: -58.4 },
  { code: 'ET', ru: 'Эфиопия', en: 'Ethiopia', lat: 9.1, lon: 40.5 },
  { code: 'KE', ru: 'Кения', en: 'Kenya', lat: 0.2, lon: 37.9 },
  { code: 'TZ', ru: 'Танзания', en: 'Tanzania', lat: -6.4, lon: 34.9 },
];

export const COUNTRY_OPTIONS: CountryInfo[] = [...COUNTRIES].sort((a, b) => a.en.localeCompare(b.en));

const BY_CODE = new Map(COUNTRIES.map((country) => [country.code, country]));

export function countryName(code: string | null | undefined, locale: 'ru' | 'en'): string {
  if (!code) return '—';
  const info = BY_CODE.get(code.toUpperCase());
  if (!info) return code.toUpperCase();
  return locale === 'en' ? info.en : info.ru;
}

export function countryInfo(code: string): CountryInfo | undefined {
  return BY_CODE.get(code.toUpperCase());
}
