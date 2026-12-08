import { waitUntil } from '@vercel/functions';
import { getRedis } from './lib/redis.ts';
import { isBot, normalizeCity, recordForecast } from './lib/stats.ts';

// Vercel Routing Middleware. It runs before the CDN cache, so it sees every forecast lookup,
// including the cache hits /api/clouds (s-maxage=900) never receives. Returning nothing lets
// the request continue untouched; the count is written after the response via waitUntil, so it
// can neither slow nor fail a request.

export const config = { matcher: '/api/clouds' };

export function recordingEnabled(env: Record<string, string | undefined> = process.env): boolean {
  return env.VERCEL_ENV === 'production' || env.STATS_RECORD === '1';
}

let lastErrorLog = 0;

export async function countForecast(request: Request): Promise<void> {
  try {
    const redis = getRedis();
    if (!redis) return;
    const bot = isBot(request.headers.get('user-agent'));
    await recordForecast(redis, bot, normalizeCity(request.headers.get('x-vercel-ip-city')));
  } catch (err) {
    if (Date.now() - lastErrorLog > 60_000) {
      lastErrorLog = Date.now();
      console.error(JSON.stringify({ event: 'stats.record_failed', error: String(err) }));
    }
  }
}

export default function middleware(request: Request): void {
  if (request.method === 'GET' && recordingEnabled()) waitUntil(countForecast(request));
}
