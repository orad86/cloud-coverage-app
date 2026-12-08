import { wallClock } from '../../lib/time.ts';

export type Lang = 'en' | 'he';

const strings = {
  en: {
    title: 'Cloud Coverage',
    location: 'Location',
    placeholder: 'Search a town or city',
    currentLocation: 'Current location',
    useCurrent: 'Use current location',
    send: 'Send',
    sending: 'Loading…',
    change: 'Change',
    pickPlace: 'Pick a place from the list to continue.',
    noPlaces: 'No matching places in Israel',
    searching: 'Searching…',
    permissionDenied: 'Location access is blocked. Search for a place instead.',
    locationFailed: 'Could not read your position. Search for a place instead.',
    forecastFailed: 'The forecast is unavailable right now. Try again in a moment.',
    time: 'Time',
    low: 'Low',
    mid: 'Mid',
    high: 'High',
    total: 'Total',
    now: 'Now',
    through: 'Forecast through',
    legend: 'Large disc: median of 6 models. Small discs below it: ECMWF, GFS, ICON, then UKMO, JMA, GEM.',
    subtitle: 'Hourly cloud cover for the next 7 days, from six forecast models.',
    keyClear: 'Clear',
    keyOvercast: 'Overcast',
    jumpNow: 'Jump to now',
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
    send: 'שליחה',
    sending: 'טוען…',
    change: 'שינוי',
    pickPlace: 'יש לבחור מקום מהרשימה כדי להמשיך.',
    noPlaces: 'לא נמצאו מקומות מתאימים בישראל',
    searching: 'מחפש…',
    permissionDenied: 'הגישה למיקום חסומה. אפשר לחפש מקום ידנית.',
    locationFailed: 'לא ניתן לקרוא את המיקום. אפשר לחפש מקום ידנית.',
    forecastFailed: 'התחזית אינה זמינה כרגע. כדאי לנסות שוב בעוד רגע.',
    time: 'שעה',
    low: 'נמוך',
    mid: 'בינוני',
    high: 'גבוה',
    total: 'סה״כ',
    now: 'עכשיו',
    through: 'התחזית עד',
    legend: 'עיגול גדול: חציון של 6 מודלים. עיגולים קטנים מתחתיו: ECMWF, GFS, ICON ואז UKMO, JMA, GEM.',
    subtitle: 'כיסוי עננים לפי שעה ל-7 הימים הקרובים, מ-6 מודלי תחזית.',
    keyClear: 'בהיר',
    keyOvercast: 'מעונן',
    jumpNow: 'לשעה הנוכחית',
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
