import { json } from '../lib/http.ts';
import { searchPlaces } from '../lib/open-meteo.ts';

const CACHE = 'public, s-maxage=86400, stale-while-revalidate=604800';
const HEBREW = /[\u0590-\u05FF]/;

export async function GET(request: Request): Promise<Response> {
  const params = new URL(request.url).searchParams;
  const query = (params.get('q') ?? '').trim().slice(0, 80);
  if (query.length < 2) return json([], 200, CACHE);

  const language = HEBREW.test(query) || params.get('lang') === 'he' ? 'he' : 'en';

  try {
    const results = await searchPlaces(query, language);
    const places = results
      .filter((r) => r.feature_code?.startsWith('PPL'))
      .slice(0, 8)
      .map((r) => ({ id: r.id, name: r.name, region: r.admin1 ?? '', lat: r.latitude, lon: r.longitude }));
    return json(places, 200, CACHE);
  } catch (err) {
    console.error(JSON.stringify({ event: 'places.upstream_failed', error: String(err) }));
    return json({ error: 'Place search is unavailable right now' }, 502);
  }
}
