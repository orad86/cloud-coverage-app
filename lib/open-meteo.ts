import { HOURLY_VARIABLES, MODELS, type RawForecast } from './forecast.ts';

export class UpstreamError extends Error {}

const TIMEOUT_MS = 8000;

function hosts() {
  // A paid key moves requests to Open-Meteo's commercial hosts.
  const key = process.env.OPEN_METEO_API_KEY;
  return key
    ? {
        forecast: 'https://customer-api.open-meteo.com',
        geocoding: 'https://customer-geocoding-api.open-meteo.com',
        key,
      }
    : {
        forecast: 'https://api.open-meteo.com',
        geocoding: 'https://geocoding-api.open-meteo.com',
        key: undefined,
      };
}

async function getJson<T>(url: URL): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch {
    throw new UpstreamError('Open-Meteo did not respond');
  }
  if (!response.ok) throw new UpstreamError(`Open-Meteo answered ${response.status}`);
  return (await response.json()) as T;
}

export function fetchForecast(lat: number, lon: number, days: number) {
  const h = hosts();
  const url = new URL('/v1/forecast', h.forecast);
  url.search = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lon),
    hourly: HOURLY_VARIABLES.join(','),
    models: MODELS.join(','),
    forecast_days: String(days),
    timezone: 'auto',
    ...(h.key && { apikey: h.key }),
  }).toString();
  return getJson<RawForecast>(url);
}

export interface GeocodingResult {
  id: number;
  name: string;
  admin1?: string;
  latitude: number;
  longitude: number;
  feature_code?: string;
}

export async function searchPlaces(query: string, language: 'en' | 'he') {
  const h = hosts();
  const url = new URL('/v1/search', h.geocoding);
  url.search = new URLSearchParams({
    name: query,
    count: '10',
    countryCode: 'IL',
    language,
    format: 'json',
    ...(h.key && { apikey: h.key }),
  }).toString();
  const body = await getJson<{ results?: GeocodingResult[] }>(url);
  return body.results ?? [];
}
