# Cloud Coverage

Single-page cloud cover forecast. Vite + vanilla TypeScript frontend, Vercel functions for the API.

## Layout

- `api/` Vercel handlers (`export function GET(request)`), thin wrappers.
- `lib/` logic shared by the API and the page: `forecast.ts` (models, median, trimming), `time.ts`
  (local-hour and "now" handling), `open-meteo.ts`, `http.ts`.
- `web/` the page. `web/public/fonts` holds self-hosted Plex files.
- `test/` Vitest. `vite.config.ts` sets the app root to `web/` and serves `api/*` in dev.

## Commands

`npm run dev`, `npm test`, `npm run typecheck`, `npm run build`.

## Rules that are easy to break

- Every table row must carry all six models. `buildForecast` cuts the table before the first hour
  any of the 24 cover series is null. Convective (cumulus) values don't count towards that.
- "Now" is computed with `Intl` in the forecast's IANA timezone, never the viewer's, and day labels
  are formatted from wall-clock strings pinned to UTC.
- Imports use `.ts` extensions. Use CSS logical properties so Hebrew (RTL) mirrors correctly.
- Open-Meteo's reference level for ICON cumulus heights is undocumented; don't label it AGL or MSL.
- Bump the patch version in `package.json` with every change.
