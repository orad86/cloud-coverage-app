import type { Redis } from '@upstash/redis';
import { localHour, wallClock } from './time.ts';

// Usage counters for the /admin dashboard. One forecast lookup (GET /api/clouds) is one count.
// Nothing identifying is stored: only the local hour and the Vercel-geo city name.
//
//   stats:2026-12-01            one hash per Israel-local day, kept 400 days
//     h:14          -> 12       human lookups in the 14:00 hour
//     bot           -> 3        lookups from bots / scripts (not in any total)
//     city:Haifa    -> 7        human lookups geolocated to Haifa

export const STATS_TZ = 'Asia/Jerusalem';
export const STATS_PREFIX = 'stats:';
export const STATS_TTL_SECONDS = 400 * 86_400;
export const STATS_TOP_CITIES = 10;

const BOT_UA =
  /bot|crawl|spider|slurp|curl|wget|python|go-http-client|java\/|axios|node-fetch|undici|headlesschrome|lighthouse|uptime|monitor|facebookexternalhit|whatsapp|preview/i;

/** A missing user agent counts as a bot: every real browser sends one. */
export function isBot(userAgent: string | null | undefined): boolean {
  return !userAgent || BOT_UA.test(userAgent);
}

/** Vercel URL-encodes the city header; keep it printable, bounded and never empty. */
export function normalizeCity(city: string | null | undefined): string {
  if (!city) return 'Unknown';
  let name = city;
  try {
    name = decodeURIComponent(city);
  } catch {
    // Not encoded (or malformed): use as is.
  }
  // Stripping control characters is the point of this regex.
  // eslint-disable-next-line no-control-regex
  name = name.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 60);
  return name || 'Unknown';
}

/** Date (`YYYY-MM-DD`) and hour (0-23) in Israel time. */
export function statsTime(now: Date): { date: string; hour: number } {
  const local = localHour(now, STATS_TZ); // "2026-12-01T14:00"
  return { date: local.slice(0, 10), hour: Number(local.slice(11, 13)) % 24 };
}

export function statsFields(bot: boolean, city: string, now: Date): { key: string; fields: string[] } {
  const { date, hour } = statsTime(now);
  const fields = bot ? ['bot'] : [`h:${String(hour).padStart(2, '0')}`, `city:${city}`];
  return { key: STATS_PREFIX + date, fields };
}

export async function recordForecast(redis: Redis, bot: boolean, city: string, now = new Date()): Promise<void> {
  const { key, fields } = statsFields(bot, city, now);
  const p = redis.pipeline();
  for (const field of fields) p.hincrby(key, field, 1);
  p.expire(key, STATS_TTL_SECONDS);
  await p.exec();
}

export interface DayCounts {
  date: string;
  fields: Record<string, number>;
}

export async function readDays(redis: Redis, dates: string[]): Promise<DayCounts[]> {
  if (dates.length === 0) return [];
  const p = redis.pipeline();
  for (const date of dates) p.hgetall(STATS_PREFIX + date);
  const rows = (await p.exec()) as (Record<string, unknown> | null)[];
  return dates.map((date, i) => {
    const fields: Record<string, number> = {};
    for (const [field, value] of Object.entries(rows[i] ?? {})) {
      const n = Number(value);
      if (Number.isFinite(n)) fields[field] = n;
    }
    return { date, fields };
  });
}

// Date arithmetic on `YYYY-MM-DD` at UTC midnight, so it never crosses a DST edge.

export function addDays(date: string, n: number): string {
  const d = wallClock(`${date}T00:00`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** The `n` dates ending at (and including) `end`, oldest first. */
export function lastNDates(end: string, n: number): string[] {
  return Array.from({ length: n }, (_, i) => addDays(end, i - (n - 1)));
}

/** 0 = Sunday. A calendar date's weekday doesn't depend on the time zone. */
export function weekdayOf(date: string): number {
  return wallClock(`${date}T00:00`).getUTCDay();
}

export interface DailyPoint {
  date: string;
  total: number;
}

export interface UsageSummary {
  total: number;
  prevTotal: number;
  /** Percent change against the previous period; null when it had no lookups. */
  changePct: number | null;
  /** Lookups on the last day of the range, i.e. today. */
  today: number;
  daily: DailyPoint[];
  /** heat[weekday 0=Sun][hour 0-23] */
  heat: number[][];
  heatMax: number;
  bots: number;
  cities: { name: string; count: number }[];
  otherCities: number;
}

interface DayTally {
  byHour: number[];
  total: number;
  bots: number;
  cities: Map<string, number>;
}

function tallyDay(fields: Record<string, number>): DayTally {
  const byHour = new Array<number>(24).fill(0);
  const cities = new Map<string, number>();
  let bots = 0;
  for (const [field, count] of Object.entries(fields)) {
    if (field === 'bot') {
      bots += count;
    } else if (/^h:\d{2}$/.test(field)) {
      const hour = Number(field.slice(2));
      if (hour <= 23) byHour[hour] += count;
    } else if (field.startsWith('city:')) {
      // City names may contain ':', so only the prefix is cut off.
      const name = field.slice('city:'.length);
      cities.set(name, (cities.get(name) ?? 0) + count);
    }
  }
  return { byHour, total: byHour.reduce((a, b) => a + b, 0), bots, cities };
}

/** Turns raw daily hashes into what the dashboard draws. Pure. */
export function summarize(current: DayCounts[], previous: DayCounts[], topCities = STATS_TOP_CITIES): UsageSummary {
  const heat = Array.from({ length: 7 }, () => new Array<number>(24).fill(0));
  const cityTotals = new Map<string, number>();
  const daily: DailyPoint[] = [];
  let bots = 0;

  for (const day of current) {
    const t = tallyDay(day.fields);
    const weekday = weekdayOf(day.date);
    t.byHour.forEach((n, h) => (heat[weekday][h] += n));
    t.cities.forEach((n, name) => cityTotals.set(name, (cityTotals.get(name) ?? 0) + n));
    bots += t.bots;
    daily.push({ date: day.date, total: t.total });
  }

  const total = daily.reduce((sum, d) => sum + d.total, 0);
  const prevTotal = previous.reduce((sum, d) => sum + tallyDay(d.fields).total, 0);
  const sorted = [...cityTotals]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

  return {
    total,
    prevTotal,
    changePct: prevTotal > 0 ? ((total - prevTotal) / prevTotal) * 100 : null,
    today: daily.at(-1)?.total ?? 0,
    daily,
    heat,
    heatMax: Math.max(0, ...heat.flat()),
    bots,
    cities: sorted.slice(0, topCities),
    otherCities: sorted.slice(topCities).reduce((sum, c) => sum + c.count, 0),
  };
}
