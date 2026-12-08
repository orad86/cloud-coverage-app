import type { Lang } from './i18n.ts';

export interface Coordinates {
  lat: number;
  lon: number;
}

export class LocateError extends Error {
  constructor(readonly reason: 'denied' | 'failed') {
    super(reason);
  }
}

export function currentPosition(): Promise<Coordinates> {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) return reject(new LocateError('failed'));
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({ lat: coords.latitude, lon: coords.longitude }),
      (error) => reject(new LocateError(error.code === error.PERMISSION_DENIED ? 'denied' : 'failed')),
      { timeout: 10_000, maximumAge: 300_000 },
    );
  });
}

export function formatCoordinates({ lat, lon }: Coordinates): string {
  const ns = lat >= 0 ? 'N' : 'S';
  const ew = lon >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(2)}° ${ns}, ${Math.abs(lon).toFixed(2)}° ${ew}`;
}

/**
 * Names a position with BigDataCloud's client-side endpoint; falls back to coordinates.
 * Only the ~1 km grid point leaves the browser, the same precision /api/clouds receives.
 */
export async function nameOf(position: Coordinates, lang: Lang): Promise<string> {
  const url = new URL('https://api.bigdatacloud.net/data/reverse-geocode-client');
  url.search = new URLSearchParams({
    latitude: position.lat.toFixed(2),
    longitude: position.lon.toFixed(2),
    localityLanguage: lang,
  }).toString();
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(3000) });
    if (!response.ok) throw new Error();
    const body = (await response.json()) as { city?: string; locality?: string };
    return body.city || body.locality || formatCoordinates(position);
  } catch {
    return formatCoordinates(position);
  }
}
