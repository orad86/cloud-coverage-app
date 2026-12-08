# Cloud Coverage

Single-page cloud cover forecast. Vite + vanilla TypeScript frontend, Vercel functions for the API.

## Layout

- `api/` Vercel handlers (`export function GET(request)` / `POST`), thin wrappers. `admin*.ts` serve
  the usage dashboard; `vercel.json` rewrites `/admin`, `/admin/login`, `/admin/logout` to them.
- `middleware.ts` Vercel Routing Middleware: counts each `GET /api/clouds` for the usage stats.
- `lib/` logic shared by the API and the page: `forecast.ts` (models, median, trimming), `time.ts`
  (local-hour and "now" handling), `open-meteo.ts`, `http.ts`. Usage stats: `stats.ts` (recording,
  date maths, `summarize`), `redis.ts`, `admin-auth.ts` (credentials, signed cookie, login rate
  limit), `admin-page.ts` (server-built HTML for `/admin`).
- `web/` the page. `web/public/fonts` holds self-hosted Plex files.
- `test/` Vitest. `vite.config.ts` sets the app root to `web/` and serves `api/*` in dev.
  `test/fake-redis.ts` is an in-memory stand-in for Upstash.

## Commands

`npm run dev`, `npm run lint`, `npm test`, `npm run typecheck`, `npm run build`.

TypeScript is pinned to `~6.0` because `typescript-eslint` doesn't support 7 yet (#26).

## Rules that are easy to break

- Every table row must carry all six models. `buildForecast` cuts the table before the first hour
  any of the 24 cover series (6 models × 4 layers) is null.
- "Now" is computed with `Intl` in the forecast's IANA timezone, never the viewer's, and day labels
  are formatted from wall-clock strings pinned to UTC.
- Imports use `.ts` extensions. Vercel compiles functions with the project's TypeScript, so
  `rewriteRelativeImportExtensions` in `tsconfig.json` must stay: without it the output keeps
  `.ts` specifiers and every function and the middleware crash at startup.
- Use CSS logical properties so Hebrew (RTL) mirrors correctly.
- Usage is counted only in `middleware.ts`, never in a handler: handlers miss CDN cache hits.
  Never store IPs, user agents or any identifier; the dashboard's day and hour are fixed to
  `Asia/Jerusalem` (`STATS_TZ`).
- A new route goes in the `routes` map in `vite.config.ts` (and `vercel.json` rewrites for
  `/admin*` paths), or dev won't serve it.
- Admin routes answer 404 unless `ADMIN_USERNAME`, `ADMIN_PASSWORD` and `ADMIN_SESSION_SECRET`
  (32+ chars) are all set. Escape every dynamic string in `admin-page.ts` with `escapeHtml`.
- `vercel.json` sets a strict CSP. A new third-party host the browser talks to needs a `connect-src`
  entry there; the page may not use inline scripts or styles (`/admin` may use inline styles only).
- Bump the patch version in `package.json` with every change.
