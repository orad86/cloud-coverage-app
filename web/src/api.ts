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

export const loadForecast = (lat: number, lon: number, days: number, signal: AbortSignal) =>
  get<Forecast>('/api/clouds', { lat: String(lat), lon: String(lon), days: String(days) }, signal);
