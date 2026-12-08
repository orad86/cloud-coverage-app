import { afterEach, describe, expect, it, vi } from 'vitest';
import { GET as clouds } from '../api/clouds.ts';
import { GET as places } from '../api/places.ts';
import { makeRaw } from './fixtures.ts';

function upstream(body: unknown, status = 200) {
  const fetchMock = vi.fn(async (_url: URL) => Response.json(body, { status }));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

const requestedUrl = (fetchMock: ReturnType<typeof upstream>) => fetchMock.mock.calls[0][0];

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('GET /api/clouds', () => {
  const call = (query: string) => clouds(new Request(`http://localhost/api/clouds?${query}`));

  it.each([
    ['lat=91&lon=34'],
    ['lat=32&lon=-181'],
    ['lat=32'],
    ['lat=abc&lon=34'],
    ['lat=32&lon=34&days=2'],
    ['lat=32&lon=34&days=16'],
  ])('rejects %s', async (query) => {
    const fetchMock = upstream({});
    const response = await call(query);
    expect(response.status).toBe(400);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('asks Open-Meteo for six models on a rounded grid point', async () => {
    const fetchMock = upstream(makeRaw());
    const response = await call('lat=32.0809&lon=34.7806&days=7');
    const url = requestedUrl(fetchMock);

    expect(response.status).toBe(200);
    expect(url.origin).toBe('https://api.open-meteo.com');
    expect(url.searchParams.get('latitude')).toBe('32.08');
    expect(url.searchParams.get('longitude')).toBe('34.78');
    expect(url.searchParams.get('forecast_days')).toBe('7');
    expect(url.searchParams.get('timezone')).toBe('auto');
    expect(url.searchParams.get('models')?.split(',')).toHaveLength(6);
    expect(url.searchParams.get('hourly')).toBe('cloud_cover_low,cloud_cover_mid,cloud_cover_high,cloud_cover');
    expect(url.searchParams.has('apikey')).toBe(false);
  });

  it('defaults to three days and lets the CDN cache the answer', async () => {
    const fetchMock = upstream(makeRaw());
    const response = await call('lat=32&lon=34');
    expect(requestedUrl(fetchMock).searchParams.get('forecast_days')).toBe('3');
    expect(response.headers.get('cache-control')).toContain('s-maxage=900');
    expect((await response.json()).hours).toHaveLength(6);
  });

  it('switches to the commercial host when a key is set', async () => {
    vi.stubEnv('OPEN_METEO_API_KEY', 'secret');
    const fetchMock = upstream(makeRaw());
    await call('lat=32&lon=34');
    const url = requestedUrl(fetchMock);
    expect(url.origin).toBe('https://customer-api.open-meteo.com');
    expect(url.searchParams.get('apikey')).toBe('secret');
  });

  it('answers 502 when Open-Meteo fails, and logs why', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    upstream({ error: true }, 500);
    const response = await call('lat=32&lon=34');
    expect(response.status).toBe(502);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(JSON.parse(log.mock.calls[0][0] as string)).toMatchObject({
      event: 'clouds.upstream_failed',
      error: expect.stringContaining('500'),
    });
  });

  it('answers 502 when Open-Meteo is unreachable', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('network')));
    expect((await call('lat=32&lon=34')).status).toBe(502);
  });

  it('answers 502 when no hour has data from every model', async () => {
    upstream(makeRaw({ endsAt: { jma_seamless: 0 } }));
    expect((await call('lat=32&lon=34')).status).toBe(502);
  });
});

describe('GET /api/places', () => {
  const call = (query: string) => places(new Request(`http://localhost/api/places?${query}`));

  const results = [
    { id: 1, name: 'Tel Aviv', admin1: 'Tel Aviv', latitude: 32.08, longitude: 34.78, feature_code: 'PPLA' },
    { id: 2, name: 'Tel Rosh', admin1: 'Northern District', latitude: 33.04, longitude: 35.33, feature_code: 'MT' },
    { id: 3, name: 'Telamim', admin1: 'Southern District', latitude: 31.56, longitude: 34.67, feature_code: 'PPL' },
  ];

  it('skips the upstream call for queries under two characters', async () => {
    const fetchMock = upstream({});
    const response = await call('q=t');
    expect(await response.json()).toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('keeps populated places in Israel and trims the fields', async () => {
    const fetchMock = upstream({ results });
    const response = await call('q=tel&lang=en');
    const url = requestedUrl(fetchMock);

    expect(url.searchParams.get('countryCode')).toBe('IL');
    expect(url.searchParams.get('language')).toBe('en');
    expect(await response.json()).toEqual([
      { id: 1, name: 'Tel Aviv', region: 'Tel Aviv', lat: 32.08, lon: 34.78 },
      { id: 3, name: 'Telamim', region: 'Southern District', lat: 31.56, lon: 34.67 },
    ]);
    expect(response.headers.get('cache-control')).toContain('s-maxage=86400');
  });

  it('searches in Hebrew when the query is Hebrew or the UI is', async () => {
    const hebrewQuery = upstream({});
    await call(`q=${encodeURIComponent('חיפה')}&lang=en`);
    expect(requestedUrl(hebrewQuery).searchParams.get('language')).toBe('he');

    const hebrewUi = upstream({});
    await call('q=haifa&lang=he');
    expect(requestedUrl(hebrewUi).searchParams.get('language')).toBe('he');
  });

  it('returns an empty list when nothing matches', async () => {
    upstream({});
    expect(await (await call('q=zzzz')).json()).toEqual([]);
  });

  it('answers 502 when the geocoder fails, and logs why', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    upstream({}, 503);
    expect((await call('q=tel')).status).toBe(502);
    expect(JSON.parse(log.mock.calls[0][0] as string)).toMatchObject({ event: 'places.upstream_failed' });
  });
});
