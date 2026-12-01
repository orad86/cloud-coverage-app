export function json(body: unknown, status = 200, cache = 'no-store'): Response {
  return Response.json(body, { status, headers: { 'Cache-Control': cache } });
}

export const DAY_CHOICES = [1, 3, 7] as const;

export interface CloudParams {
  lat: number;
  lon: number;
  days: (typeof DAY_CHOICES)[number];
}

function number(value: string | null, min: number, max: number): number | null {
  if (value === null || value.trim() === '') return null;
  const n = Number(value);
  return Number.isFinite(n) && n >= min && n <= max ? n : null;
}

export function parseCloudParams(params: URLSearchParams): CloudParams | null {
  const lat = number(params.get('lat'), -90, 90);
  const lon = number(params.get('lon'), -180, 180);
  const days = Number(params.get('days') ?? 3);
  if (lat === null || lon === null || !DAY_CHOICES.includes(days as CloudParams['days'])) return null;
  // ~1 km grid: nearby searches share a cached response.
  return {
    lat: Math.round(lat * 100) / 100,
    lon: Math.round(lon * 100) / 100,
    days: days as CloudParams['days'],
  };
}
