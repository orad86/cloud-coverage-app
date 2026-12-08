# Architecture

Cloud Coverage is a static page plus two small API handlers on Vercel. There is no framework, no
database for the forecast, and no client-side dependency.

## Repository map

| Path | What it is |
|---|---|
| `web/` | The page. `index.html`, `src/` (vanilla TypeScript, bundled by Vite) and `public/` (self-hosted IBM Plex fonts, favicon). |
| `api/` | Vercel functions, one file per route, each exporting `GET` / `POST` as thin wrappers over `lib/`. |
| `lib/` | Logic shared by the API and the page: forecast building, time handling, the Open-Meteo client, HTTP helpers, and the usage stats and admin code. |
| `middleware.ts` | Vercel Routing Middleware that counts each forecast lookup. |
| `test/` | Vitest. `fake-redis.ts` is an in-memory stand-in for Upstash; `fixtures.ts` builds Open-Meteo responses. |
| `vite.config.ts` | Sets the app root to `web/` and serves `api/*` from the dev server. |
| `vercel.json` | `/admin*` rewrites and the security headers (CSP and friends). |

## A forecast request

```mermaid
sequenceDiagram
  participant B as Browser (web/src)
  participant M as middleware.ts
  participant C as Vercel CDN
  participant A as api/clouds.ts
  participant O as Open-Meteo
  B->>M: GET /api/clouds?lat=32.79&lon=34.99&days=7
  M-->>M: count the lookup (after the response, via waitUntil)
  M->>C: continue
  C->>A: cache miss
  A->>O: one request, 6 models x 4 cover variables
  O-->>A: hourly series per model
  A-->>A: buildForecast: trim, median, min/max
  A-->>C: JSON, s-maxage=900
  C-->>B: JSON
```

1. **Place.** The user picks a place from `/api/places` (Open-Meteo geocoding, Israel only, cached a
   day) or "Current location" (browser geolocation, named by BigDataCloud from the browser).
   `web/src/api.ts` and `web/src/locate.ts` round coordinates to two decimals first, so nearby
   lookups share a CDN cache entry and no precise location leaves the browser.
2. **Upstream.** `lib/open-meteo.ts` asks for `cloud_cover_low`, `_mid`, `_high` and `cloud_cover`
   from the six models in `MODELS` (`lib/forecast.ts`) in one call, with `timezone=auto` so hours
   come back as local wall-clock strings. An `OPEN_METEO_API_KEY` switches to the commercial hosts.
3. **Trim.** Models publish forecasts of different lengths. `buildForecast` finds the first hour any
   of the 24 series is null and cuts the table there, so every row carries all six models. If no
   hour qualifies it throws `NoCoverageError`, and the handler answers 502.
4. **Summarise.** For each hour and layer it keeps the six values in a fixed order plus their
   median, minimum and maximum.
5. **Render.** `web/src/forecast-view.ts` draws a table: one row per hour, one sky disc per layer
   (`web/src/disc.ts`). The large disc is the median and the six small discs are the models.

## Time

Open-Meteo returns local wall-clock strings such as `2026-12-01T14:00`, with no offset.

- **"Now"** is `localHour(new Date(), forecast.timezone)` in `lib/time.ts`: the current hour in the
  *forecast's* IANA zone, computed with `Intl`, matched against those strings. The viewer's own zone
  never enters into it.
- **Day labels** come from `wallClock()`, which pins a wall-clock string to UTC and formats it with
  `timeZone: 'UTC'`, so the label can't shift by the viewer's offset.
- The page re-renders when the hour rolls over, so the "Now" row stays right on a page left open.

## Languages

`web/src/i18n.ts` holds every string in English and Hebrew. Switching language sets `lang` and `dir`
on `<html>`, and the CSS uses logical properties throughout, so the layout mirrors with no
RTL-specific rules. The language, place and coordinates live in the URL, which makes a forecast
shareable.

## Usage stats and `/admin`

Optional, and off unless configured.

- **Counting.** `middleware.ts` matches only `/api/clouds` and runs before the CDN cache, so cache
  hits are counted too, which a handler could not do. It writes after the response via `waitUntil`,
  so it never slows or fails a request. It records only on production (`VERCEL_ENV`) or with
  `STATS_RECORD=1`.
- **Storage.** `lib/stats.ts` increments one Redis hash per Israel-local day (`stats:YYYY-MM-DD`,
  400-day TTL): `h:HH` for the hour, `city:<name>` from Vercel's IP geolocation, and `bot` for user
  agents that look automated. Nothing identifying is stored.
- **Dashboard.** `api/admin.ts` reads the range and the period before it, `summarize()` turns the
  hashes into totals, a daily series, a weekday × hour grid and top cities, and `lib/admin-page.ts`
  renders server-side HTML with no JavaScript.
- **Auth.** `lib/admin-auth.ts`: credentials come only from `ADMIN_*` environment variables (404 if
  any is missing), compared as SHA-256 digests in constant time. The session is a stateless
  `expiry.HMAC` cookie. Logins are limited to five a minute per IP with a Redis fixed window that
  fails closed.

## Dev server

`npm run dev` runs Vite with a small plugin (`localApi` in `vite.config.ts`). It maps the paths in
its `routes` table to `api/*.ts`, builds a Web `Request`, calls the exported handler and writes the
`Response` back. It stands in for the middleware too. A new route must be added to that table, and
`/admin*` paths also to the `vercel.json` rewrites. In dev, `.env` and `.env.local` are loaded into
`process.env`; in tests they are not.

## Deployment

Vercel builds the page with `vite build` into `dist/` and compiles each `api/*.ts` and
`middleware.ts` with the project's TypeScript. The `.ts` import specifiers are rewritten to `.js` by
`rewriteRelativeImportExtensions` in `tsconfig.json`. `vercel.json` adds the `/admin*` rewrites and
the security headers: a strict CSP for the page (`script-src 'self'`, `connect-src` limited to the
site and BigDataCloud) and a no-script CSP for `/admin`.
