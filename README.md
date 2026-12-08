# Cloud Coverage

Hourly low, mid, high and total cloud cover for a place in Israel, combined from six
weather models. Choose a place (or your current position) and read the seven-day
forecast as a table with the current hour marked. The page works in English and Hebrew
(right-to-left) and follows the system light or dark theme.

## Data

Everything comes from [Open-Meteo](https://open-meteo.com/) in one forecast request:

| Model | Source |
|---|---|
| `ecmwf_ifs` | ECMWF IFS |
| `gfs_seamless` | NOAA GFS |
| `icon_seamless` | DWD ICON |
| `ukmo_seamless` | UK Met Office |
| `jma_seamless` | JMA |
| `gem_seamless` | Environment Canada GEM |

All six return low, mid and high cloud cover for at least seven days over Israel.
Models publish different lengths of forecast, so the table ends at the last hour every
model covers. Other models were left out because they run short (ARPEGE about 5 days, CMA
3 days), have no data for the region (BOM), or only repeat ECMWF (KNMI, DMI, MET Norway).

- Each Low, Mid, High and Total cell shows cloud cover as a sky disc: a dark wedge sweeps
  clockwise from 12 o'clock and a full disc is overcast. The large disc is the median of the
  six models. The six small discs under it are the models themselves, in a fixed order:
  ECMWF, GFS, ICON on the first line and UKMO, JMA, GEM on the second.
- There are no printed percentages. Hover a cell for the exact value and the model range;
  screen readers read the value too.

Place search uses the Open-Meteo geocoding API, limited to Israel. "Current location" is
named with BigDataCloud's client-side reverse geocoding, falling back to coordinates. Only
coordinates rounded to two decimals (about 1 km) are sent to it.

The free Open-Meteo API is for non-commercial use. Set `OPEN_METEO_API_KEY` to use their
commercial hosts instead.

## Run it

```sh
npm install
npm run dev        # http://localhost:5173, API handlers included
npm run lint
npm test
npm run typecheck
npm run build
```

Geolocation only works on `localhost` or over HTTPS.

## API

- `GET /api/places?q=<text>&lang=en|he` returns `[{ id, name, region, lat, lon }]`.
- `GET /api/clouds?lat=&lon=&days=1|3|7` (the page always asks for 7) returns the hourly summary. Bad input gets a `400`,
  an Open-Meteo failure a `502`.

Responses carry CDN cache headers (15 minutes for forecasts, a day for places), and the client
rounds coordinates to two decimals so nearby searches share a cached answer.

## Usage stats

A private dashboard at `/admin` shows how many forecasts are looked up: a total for the
chosen range (7, 30 or 90 days) compared with the period before it, today so far, a daily
chart, a weekday × hour heatmap and the top cities.

- **What counts.** One `GET /api/clouds`, i.e. one forecast lookup (a search, a locate or an
  opened link). `middleware.ts` (Vercel Routing Middleware) counts it before the CDN cache, so
  cache hits are counted too. The write happens after the response and never fails a request.
- **What's stored.** Only the Israel-local hour and the city from Vercel's IP geolocation, in
  Upstash Redis: one hash per day (`stats:YYYY-MM-DD`), kept 400 days. No IPs, user agents or
  identifiers are stored. Bots are counted separately and left out of every total.
- **Access.** A login form with an HMAC-signed, 8-hour `HttpOnly` cookie and five login attempts
  a minute per IP. Every admin route returns `404` unless all three `ADMIN_*` variables are set.

Set-up:

1. Add Upstash Redis to the Vercel project from the Marketplace. This sets `KV_REST_API_URL` and
   `KV_REST_API_TOKEN`.
2. Add `ADMIN_USERNAME`, `ADMIN_PASSWORD` and `ADMIN_SESSION_SECRET` (at least 32 characters, e.g.
   `openssl rand -hex 32`) as sensitive environment variables.
3. Redeploy. Production records automatically. To try it locally, run `vercel env pull .env.local`,
   add `STATS_RECORD=1` and run `npm run dev`. Cities show as "Unknown" off Vercel.

## Deploying

Deployed on Vercel: `api/` becomes serverless functions and `vite build` produces the static
page in `dist/`. Import the repository in Vercel and add `OPEN_METEO_API_KEY` only if you have
a paid key, plus the usage-stats variables above.

Fonts are IBM Plex Sans and IBM Plex Sans Hebrew (SIL Open Font License 1.1), self-hosted in
`web/public/fonts`.
