import { describe, expect, it } from 'vitest';
import {
  addDays,
  isBot,
  lastNDates,
  normalizeCity,
  readDays,
  recordForecast,
  STATS_TTL_SECONDS,
  statsFields,
  statsTime,
  summarize,
  weekdayOf,
  type DayCounts,
} from '../lib/stats.ts';
import { fakeRedis } from './fake-redis.ts';

describe('isBot', () => {
  it.each([
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
  ])('counts browsers as people: %s', (ua) => expect(isBot(ua)).toBe(false));

  it.each([
    'Googlebot/2.1 (+http://www.google.com/bot.html)',
    'curl/8.7.1',
    'python-requests/2.32.3',
    'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/131.0.0.0 Safari/537.36',
    'WhatsApp/2.24.1 A',
    'node-fetch/1.0',
  ])('flags bots: %s', (ua) => expect(isBot(ua)).toBe(true));

  it('treats a missing user agent as a bot', () => {
    expect(isBot(null)).toBe(true);
    expect(isBot('')).toBe(true);
  });
});

describe('normalizeCity', () => {
  it('decodes the Vercel header', () => expect(normalizeCity('Tel%20Aviv')).toBe('Tel Aviv'));
  it('keeps malformed encodings as is', () => expect(normalizeCity('100%')).toBe('100%'));
  it('strips control characters and trims', () => expect(normalizeCity(' Hai\u0000fa\n ')).toBe('Haifa'));
  it('caps the length', () => expect(normalizeCity('x'.repeat(100))).toHaveLength(60));
  it.each([null, undefined, '', '   '])('falls back to Unknown for %j', (city) =>
    expect(normalizeCity(city)).toBe('Unknown'),
  );
});

describe('statsTime', () => {
  it('buckets by Israel time in winter (UTC+2)', () => {
    expect(statsTime(new Date('2026-12-01T22:30:00Z'))).toEqual({ date: '2026-12-02', hour: 0 });
  });

  it('buckets by Israel time in summer (UTC+3)', () => {
    expect(statsTime(new Date('2026-07-01T20:59:00Z'))).toEqual({ date: '2026-07-01', hour: 23 });
    expect(statsTime(new Date('2026-07-01T21:00:00Z'))).toEqual({ date: '2026-07-02', hour: 0 });
  });

  it('follows the October switch back to winter time', () => {
    // Israel leaves DST at 02:00 local on Sunday 25 October 2026.
    expect(statsTime(new Date('2026-10-24T22:30:00Z')).hour).toBe(1);
    expect(statsTime(new Date('2026-10-25T00:30:00Z')).hour).toBe(2);
  });
});

describe('statsFields', () => {
  const now = new Date('2026-12-01T12:15:00Z'); // 14:15 in Israel

  it('records the hour and city for people', () => {
    expect(statsFields(false, 'Haifa', now)).toEqual({ key: 'stats:2026-12-01', fields: ['h:14', 'city:Haifa'] });
  });

  it('records bots without hour or city', () => {
    expect(statsFields(true, 'Haifa', now)).toEqual({ key: 'stats:2026-12-01', fields: ['bot'] });
  });
});

describe('recordForecast / readDays', () => {
  it('increments the day hash, refreshes the TTL and reads it back', async () => {
    const { redis, ttls } = fakeRedis();
    const now = new Date('2026-12-01T12:15:00Z');
    await recordForecast(redis, false, 'Haifa', now);
    await recordForecast(redis, false, 'Haifa', now);
    await recordForecast(redis, true, 'Unknown', now);
    expect(ttls.get('stats:2026-12-01')).toBe(STATS_TTL_SECONDS);

    const days = await readDays(redis, ['2026-11-30', '2026-12-01']);
    expect(days).toEqual([
      { date: '2026-11-30', fields: {} },
      { date: '2026-12-01', fields: { 'h:14': 2, 'city:Haifa': 2, bot: 1 } },
    ]);
  });
});

describe('date maths', () => {
  it('adds days across month, year and DST edges', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(addDays('2026-10-25', 1)).toBe('2026-10-26');
  });

  it('lists the last n dates oldest first', () => {
    expect(lastNDates('2026-12-01', 3)).toEqual(['2026-11-29', '2026-11-30', '2026-12-01']);
  });

  it('knows the weekday', () => {
    expect(weekdayOf('2026-12-01')).toBe(2); // Tuesday
    expect(weekdayOf('2026-12-06')).toBe(0); // Sunday
  });
});

describe('summarize', () => {
  const day = (date: string, fields: Record<string, number>): DayCounts => ({ date, fields });

  it('totals people, compares with the previous period and keeps bots apart', () => {
    const s = summarize(
      [day('2026-11-30', { 'h:09': 2, 'h:21': 1, bot: 5 }), day('2026-12-01', { 'h:14': 3 })],
      [day('2026-11-28', { 'h:10': 4 })],
    );
    expect(s.total).toBe(6);
    expect(s.prevTotal).toBe(4);
    expect(s.changePct).toBe(50);
    expect(s.today).toBe(3);
    expect(s.bots).toBe(5);
    expect(s.daily).toEqual([
      { date: '2026-11-30', total: 3 },
      { date: '2026-12-01', total: 3 },
    ]);
  });

  it('has no change when the previous period was empty', () => {
    expect(summarize([day('2026-12-01', { 'h:01': 1 })], [day('2026-11-30', {})]).changePct).toBeNull();
  });

  it('fills the weekday × hour heatmap', () => {
    const s = summarize([day('2026-11-30', { 'h:09': 2 }), day('2026-12-07', { 'h:09': 3, 'h:23': 1 })], []);
    expect(s.heat[1][9]).toBe(5); // both are Mondays
    expect(s.heat[1][23]).toBe(1);
    expect(s.heatMax).toBe(5);
  });

  it('ranks cities and folds the rest into Other', () => {
    const s = summarize(
      [
        day('2026-11-30', { 'city:Haifa': 3, 'city:Eilat': 1, 'city:Tel Aviv': 2 }),
        day('2026-12-01', { 'city:Eilat': 1, 'city:Acre': 1, 'city:Weird:Name': 4 }),
      ],
      [],
      3,
    );
    expect(s.cities).toEqual([
      { name: 'Weird:Name', count: 4 },
      { name: 'Haifa', count: 3 },
      { name: 'Eilat', count: 2 },
    ]);
    expect(s.otherCities).toBe(3);
  });

  it('ignores malformed fields', () => {
    const s = summarize([day('2026-12-01', { 'h:24': 9, 'h:x': 9, 'h:1': 9, 'h:05:web': 9, nonsense: 9 })], []);
    expect(s.total).toBe(0);
  });

  it('handles empty data', () => {
    const s = summarize([], []);
    expect(s).toMatchObject({ total: 0, today: 0, heatMax: 0, cities: [], otherCities: 0, changePct: null });
  });
});
