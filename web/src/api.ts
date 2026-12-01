import type { Forecast } from '../../lib/forecast.ts';
import type { Lang } from './i18n.ts';

export interface Place {
  id: number;
  name: string;
  region: string;
  lat: number;
  lon: number;
}

async function get<T>(path: string, params: Record<string, string>, signal?: AbortSignal): Promise<T> {
  const response = await fetch(`${path}?${new URLSearchParams(params)}`, { signal });
  if (!response.ok) throw new Error(`${path} answered ${response.status}`);
  return (await response.json()) as T;
}

export const searchPlaces = (q: string, lang: Lang, signal: AbortSignal) =>
  get<Place[]>('/api/places', { q, lang }, signal);

const FORECAST_DAYS = 7;

export const loadForecast = (lat: number, lon: number, signal: AbortSignal) =>
  get<Forecast>('/api/clouds', { lat: lat.toFixed(2), lon: lon.toFixed(2), days: String(FORECAST_DAYS) }, signal);
