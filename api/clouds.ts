import { buildForecast } from '../lib/forecast.ts';
import { json, parseCloudParams } from '../lib/http.ts';
import { fetchForecast } from '../lib/open-meteo.ts';

const CACHE = 'public, s-maxage=900, stale-while-revalidate=3600';

export async function GET(request: Request): Promise<Response> {
  const params = parseCloudParams(new URL(request.url).searchParams);
  if (!params) return json({ error: 'Invalid lat, lon or days' }, 400);

  try {
    const raw = await fetchForecast(params.lat, params.lon, params.days);
    return json(buildForecast(raw), 200, CACHE);
  } catch (err) {
    console.error(JSON.stringify({ event: 'clouds.upstream_failed', error: String(err) }));
    return json({ error: 'Forecast is unavailable right now' }, 502);
  }
}
