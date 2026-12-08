import { afterEach, describe, expect, it, vi } from 'vitest';
import { formatCoordinates, nameOf } from '../web/src/locate.ts';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('nameOf', () => {
  const position = { lat: 32.794046, lon: 34.989571 };

  it('sends only the ~1 km grid point to BigDataCloud', async () => {
    const fetchMock = vi.fn(async (_url: URL) => Response.json({ city: 'Haifa' }));
    vi.stubGlobal('fetch', fetchMock);

    expect(await nameOf(position, 'en')).toBe('Haifa');
    const url = fetchMock.mock.calls[0][0];
    expect(url.searchParams.get('latitude')).toBe('32.79');
    expect(url.searchParams.get('longitude')).toBe('34.99');
    expect(url.searchParams.get('localityLanguage')).toBe('en');
  });

  it('falls back to coordinates when the lookup fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('network')));
    expect(await nameOf(position, 'he')).toBe(formatCoordinates(position));
  });
});
