import { wallClock } from '../../lib/time.ts';

export type Lang = 'en' | 'he';

const strings = {
  en: {
    title: 'Cloud cover',
    location: 'Location',
    placeholder: 'Search a town or city',
    currentLocation: 'Current location',
    useCurrent: 'Use current location',
    range: 'Forecast range',
    day1: '1 day',
    day3: '3 days',
    day7: '7 days',
    send: 'Send',
    sending: 'Loading…',
    change: 'Change',
    pickPlace: 'Pick a place from the list to continue.',
    noPlaces: 'No matching places in Israel',
    searching: 'Searching…',
    permissionDenied: 'Location access is blocked. Search for a place instead.',
    locationFailed: 'Could not read your position. Search for a place instead.',
    forecastFailed: 'The forecast is unavailable right now. Try again in a moment.',
    consensus: 'Consensus',
    byModel: 'By model',
    view: 'View',
    layer: 'Cloud layer',
    time: 'Time',
    low: 'Low',
    mid: 'Mid',
    high: 'High',
    total: 'Total',
    cumulus: 'Cumulus · ICON',
    now: 'Now',
    through: 'Forecast through',
    legend: 'Median of 6 models. The pale band shows the range between the lowest and highest model.',
    cumulusNote: 'Cumulus heights come from ICON alone and are shown only when it forecasts convective cloud.',
    credit: 'Weather data by',
    coordinates: 'Coordinates',
    languageSwitch: 'Language',
  },
  he: {
    title: 'כיסוי עננים',
    location: 'מיקום',
    placeholder: 'חיפוש עיר או יישוב',
    currentLocation: 'המיקום הנוכחי',
    useCurrent: 'שימוש במיקום הנוכחי',
    range: 'טווח תחזית',
    day1: 'יום',
    day3: '3 ימים',
    day7: '7 ימים',
    send: 'שליחה',
    sending: 'טוען…',
    change: 'שינוי',
    pickPlace: 'יש לבחור מקום מהרשימה כדי להמשיך.',
    noPlaces: 'לא נמצאו מקומות מתאימים בישראל',
    searching: 'מחפש…',
    permissionDenied: 'הגישה למיקום חסומה. אפשר לחפש מקום ידנית.',
    locationFailed: 'לא ניתן לקרוא את המיקום. אפשר לחפש מקום ידנית.',
    forecastFailed: 'התחזית אינה זמינה כרגע. כדאי לנסות שוב בעוד רגע.',
    consensus: 'ממוצע מודלים',
    byModel: 'לפי מודל',
    view: 'תצוגה',
    layer: 'שכבת עננים',
    time: 'שעה',
    low: 'נמוך',
    mid: 'בינוני',
    high: 'גבוה',
    total: 'סה״כ',
    cumulus: 'קומולוס · ICON',
    now: 'עכשיו',
    through: 'התחזית עד',
    legend: 'חציון של 6 מודלים. הפס הבהיר מראה את הטווח בין המודל הנמוך ביותר לגבוה ביותר.',
    cumulusNote: 'גבהי הקומולוס מבוססים על ICON בלבד ומוצגים רק כשהמודל צופה ענני הסעה.',
    credit: 'נתוני מזג אוויר מאת',
    coordinates: 'קואורדינטות',
    languageSwitch: 'שפה',
  },
} as const;

export type StringKey = keyof (typeof strings)['en'];

export let lang: Lang = 'en';

export function detectLang(requested: string | null): Lang {
  if (requested === 'he' || requested === 'en') return requested;
  return navigator.language.toLowerCase().startsWith('he') ? 'he' : 'en';
}

export function setLang(next: Lang): void {
  lang = next;
  document.documentElement.lang = next;
  document.documentElement.dir = next === 'he' ? 'rtl' : 'ltr';
  document.title = t('title');
}

export function t(key: StringKey): string {
  return strings[lang][key];
}

const locales: Record<Lang, string> = { en: 'en-GB', he: 'he-IL' };

export function formatDay(time: string): string {
  return new Intl.DateTimeFormat(locales[lang], {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(wallClock(time));
}

export function formatDayTime(time: string): string {
  return `${formatDay(time)}, ${time.slice(11, 16)}`;
}

export function formatHeight(metres: number): string {
  return metres < 1000 ? `${Math.round(metres / 10) * 10} m` : `${(metres / 1000).toFixed(1)} km`;
}

/** "120–540 m" when both ends share a unit, otherwise "120 m–1.2 km". */
export function formatHeightRange(base: number, top: number): string {
  const lo = formatHeight(base);
  const hi = formatHeight(top);
  const unit = (s: string) => s.slice(s.indexOf(' ') + 1);
  return unit(lo) === unit(hi) ? `${lo.slice(0, lo.indexOf(' '))}–${hi}` : `${lo}–${hi}`;
}
