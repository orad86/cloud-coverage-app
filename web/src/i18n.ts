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
    legend: 'Each disc is the sky: the dark wedge is cloud cover, and a full disc is overcast. Values are the median of 6 models.',
    legendModels: 'Each disc is the sky: the dark wedge is that model’s cloud cover, and a full disc is overcast.',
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
    legend: 'כל עיגול הוא השמיים: הגזרה הכהה היא כיסוי העננים, ועיגול מלא פירושו שמיים מעוננים לגמרי. הערכים הם חציון של 6 מודלים.',
    legendModels: 'כל עיגול הוא השמיים: הגזרה הכהה היא כיסוי העננים של אותו מודל, ועיגול מלא פירושו שמיים מעוננים לגמרי.',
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

const feet = new Intl.NumberFormat('en-US');

/** Metres to feet, rounded to the nearest 100 ft: "6,600–7,200 ft". */
export function formatHeightRange(baseMetres: number, topMetres: number): string {
  const round = (metres: number) => feet.format(Math.round((metres * 3.28084) / 100) * 100);
  return `${round(baseMetres)}–${round(topMetres)} ft`;
}
