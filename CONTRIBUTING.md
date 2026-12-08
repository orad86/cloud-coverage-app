# Contributing

Thanks for helping. This is a small, deliberately simple app: a static page, two API handlers and no
framework. Changes that keep it that way are the easiest to merge.

By taking part you agree to the [Code of Conduct](CODE_OF_CONDUCT.md). Contributions are licensed
under the repository's [MIT license](LICENSE). Security problems go through
[SECURITY.md](SECURITY.md), not a public issue.

## Before you start

- **Small fix or docs change:** open a pull request directly.
- **Anything larger:** open an issue first so we can agree on the approach before you spend time on
  it. Issues labelled `good first issue` or `help wanted` are a good place to start.

## Set up

Requires Node 22 (see `.nvmrc`) and npm.

```bash
git clone https://github.com/orad86/cloud-coverage-app.git
cd cloud-coverage-app
npm ci
npm test
npm run dev        # http://localhost:5173, API handlers included
```

Neither the tests nor the dev server need credentials: the forecast comes from Open-Meteo's free
API. The optional usage dashboard needs Upstash Redis; see "Usage dashboard" in the
[README](README.md#usage-dashboard-optional).

## Making a change

1. Branch off `main`: `feat/...`, `fix/...`, `docs/...`.
2. Make the change, with tests where there is logic to test.
3. Run the four checks CI runs:

   ```bash
   npm run lint
   npm run typecheck
   npm test
   npm run build
   ```

4. Open a pull request using the template. Link the issue with `Closes #N`.

Keep each pull request to one concern. Update the docs a change touches, bump the patch version in
`package.json`, and add a line under `[Unreleased]` in [CHANGELOG.md](CHANGELOG.md).

## Rules that matter here

These are easy to break and each has a reason behind it:

- **Every table row carries all six models.** `buildForecast` in `lib/forecast.ts` cuts the table
  before the first hour any of the 24 cover series (6 models × 4 layers) is null. Never fill or
  interpolate a gap.
- **"Now" is the forecast's time, not the viewer's.** It is computed with `Intl` in the forecast's
  IANA timezone (`lib/time.ts`), and day labels are formatted from wall-clock strings pinned to UTC.
  Someone in London looking at Haifa sees Haifa's hours.
- **Hebrew is a first-class language.** Every user-visible string goes in both `en` and `he` in
  `web/src/i18n.ts`. Use CSS logical properties (`margin-inline-start`, `inset-block-end`), never
  `left`/`right`, so right-to-left mirrors correctly. Check UI changes in both languages and both
  themes.
- **Imports use `.ts` extensions.** `rewriteRelativeImportExtensions` in `tsconfig.json` turns them
  into `.js` when Vercel compiles the functions. Removing it crashes every function at startup.
- **TypeScript stays on 6.0** until `typescript-eslint` supports 7 (#26).
- **Anonymous usage counts only.** Usage is counted in `middleware.ts` and nowhere else, because
  handlers miss CDN cache hits. Never store an IP, a user agent or any other identifier. The
  dashboard's day and hour are fixed to `Asia/Jerusalem` (`STATS_TZ`).
- **Location precision.** Coordinates leave the browser rounded to two decimals (about 1 km), both to
  `/api/clouds` and to BigDataCloud. Keep it that way.
- **New routes are registered twice:** in the `routes` map in `vite.config.ts` (or dev won't serve
  them) and, for `/admin*` paths, in the `vercel.json` rewrites.
- **Strict CSP.** `vercel.json` sets the Content-Security-Policy. The page may not use inline scripts
  or styles. A new third-party host the browser talks to needs a `connect-src` entry.
- **`/admin` is off unless configured.** Every admin route answers 404 unless `ADMIN_USERNAME`,
  `ADMIN_PASSWORD` and `ADMIN_SESSION_SECRET` (32+ characters) are all set. There are no default
  credentials anywhere, not even sample values. Escape every dynamic string in `lib/admin-page.ts`
  with `escapeHtml`.
- **Strict TypeScript and ESLint.** `any` needs a comment explaining why.
- **No new dependencies without a specific reason.** The runtime dependencies are
  `@upstash/redis` and `@vercel/functions`; the page itself has none.
- **No emoji in source or docs.**

## Where things live

[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) maps the repository and explains how a request flows
from the page to Open-Meteo and back.
