# Cloud Coverage

[![CI](https://github.com/orad86/cloud-coverage-app/actions/workflows/ci.yml/badge.svg)](https://github.com/orad86/cloud-coverage-app/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
![TypeScript strict](https://img.shields.io/badge/TypeScript-strict-3178c6)
![No framework](https://img.shields.io/badge/framework-none-lightgrey)

**Hourly low, mid, high and total cloud cover for any place in Israel, from six weather models at
once.**

[**Live app**](https://cloud-coverage-app.vercel.app) &middot;
[Report a bug](https://github.com/orad86/cloud-coverage-app/issues/new/choose) &middot;
[Contributing](CONTRIBUTING.md)

![A seven-day Haifa forecast: one row per hour, with a sky disc per cloud layer](docs/images/desktop.png)

> **Not for flight planning.** This is an unofficial tool that shows raw numerical model output. It
> is not an aviation weather product, and the models can be wrong. Pilots must use official
> aviation weather sources.

## What it does

Pick a town, or use your current location, and read a seven-day forecast as a table with the current
hour marked. One forecast model is a single opinion; six side by side show how sure the forecast is.

| Hebrew, on a phone, in dark mode | Agreement at a glance |
|---|---|
| <img src="docs/images/mobile-he-dark.png" alt="The forecast in Hebrew, right to left, in dark mode on a phone" width="320"> | ![The current hour's row: a large median disc above six small model discs in each layer](docs/images/detail.png) |
| The page works in English and Hebrew (right to left) and follows the system light or dark theme. | The large disc is the median of the six models. The small discs under it are the models themselves, so a split forecast is obvious. |

### Features

- **Six models in one table.** ECMWF, GFS, ICON, UKMO, JMA and GEM, from a single Open-Meteo
  request.
- **Four layers.** Low, mid, high and total cloud cover for every hour.
- **Sky discs, not numbers.** A dark wedge sweeps clockwise from 12 o'clock, and a full disc is
  overcast. Hover a cell for the exact values and the model range. Screen readers read the values.
- **The forecast's own clock.** "Now" and the day labels follow the place's time zone, not yours.
- **Shareable.** The place and language live in the URL.
- **Light and fast.** No framework, no client-side dependencies and no third-party scripts. The page
  is under 10 kB of JavaScript and CSS, gzipped.

## The models

| Model | Source |
|---|---|
| `ecmwf_ifs` | ECMWF IFS |
| `gfs_seamless` | NOAA GFS |
| `icon_seamless` | DWD ICON |
| `ukmo_seamless` | UK Met Office |
| `jma_seamless` | JMA |
| `gem_seamless` | Environment Canada GEM |

All six return low, mid and high cloud cover for at least seven days over Israel. Models publish
forecasts of different lengths, so the table ends at the last hour every model covers. Other models
were left out because they run short (ARPEGE about 5 days, CMA 3 days), have no data for the region
(BOM), or only repeat ECMWF (KNMI, DMI, MET Norway).

## Quick start

Requires Node 22 (see `.nvmrc`). No API keys are needed.

```sh
git clone https://github.com/orad86/cloud-coverage-app.git
cd cloud-coverage-app
npm ci
npm run dev        # http://localhost:5173, API handlers included
```

| Command | What it does |
|---|---|
| `npm run dev` | Vite dev server. It also serves `api/*` through the same handlers Vercel runs. |
| `npm run lint` | ESLint |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | Vitest (`npm run test:watch` to keep it running) |
| `npm run build` | Builds the static page into `dist/` |

Geolocation only works on `localhost` or over HTTPS.

## API

- `GET /api/places?q=<text>&lang=en|he` returns `[{ id, name, region, lat, lon }]`.
- `GET /api/clouds?lat=&lon=&days=1|3|7` returns the hourly summary (the page always asks for 7).
  Bad input gets a `400`, and an Open-Meteo failure a `502`.

Responses carry CDN cache headers (15 minutes for forecasts, a day for places). The client rounds
coordinates to two decimals, so nearby lookups share a cached answer.

## How it works

The browser asks `/api/clouds`. That handler makes one Open-Meteo request for all six models, cuts
the series at the first hour any model is missing, and returns each hour's six values with their
median, minimum and maximum. The page draws them as a table of SVG discs. Place search uses the
Open-Meteo geocoding API, limited to Israel. "Current location" is named with BigDataCloud's
client-side reverse geocoding, falling back to coordinates.

[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) has the full picture: the request flow, time handling,
languages, the usage stats and the dev server.

## Usage dashboard (optional)

A private dashboard at `/admin` shows how many forecasts are looked up: a total for the chosen range
(7, 30 or 90 days) compared with the period before it, today so far, a daily chart, a weekday × hour
heatmap and the top cities. It is off unless you configure it.

- **What counts.** One `GET /api/clouds`, i.e. one forecast lookup. `middleware.ts` (Vercel Routing
  Middleware) counts it before the CDN cache, so cache hits are counted too. The write happens after
  the response and never fails a request.
- **What's stored.** Only the Israel-local hour and the city from Vercel's IP geolocation, in
  Upstash Redis: one hash per day, kept 400 days. No IPs, user agents or identifiers. Bots are
  counted separately and left out of every total.
- **Access.** A login form with an HMAC-signed, 8-hour `HttpOnly` cookie and five login attempts a
  minute per IP. Every admin route returns `404` unless all three `ADMIN_*` variables are set.

To set it up:

1. Add Upstash Redis to the Vercel project from the Marketplace. This sets `KV_REST_API_URL` and
   `KV_REST_API_TOKEN`.
2. Add `ADMIN_USERNAME`, `ADMIN_PASSWORD` and `ADMIN_SESSION_SECRET` (at least 32 characters, e.g.
   `openssl rand -hex 32`) as sensitive environment variables.
3. Redeploy. Production records automatically. To try it locally, run `vercel env pull .env.local`,
   add `STATS_RECORD=1` and run `npm run dev`. Cities show as "Unknown" off Vercel.

All variables are listed in [.env.example](.env.example).

## Deploying

Import the repository in Vercel: `api/` becomes serverless functions, and `vite build` produces the
static page in `dist/`. Nothing else is required. Add `OPEN_METEO_API_KEY` only if you have a paid
Open-Meteo key (the free API is for non-commercial use), plus the dashboard variables above if you
want usage stats. `vercel.json` sets the security headers, including a strict Content-Security-Policy.

## Privacy and security

The forecast page sets no cookies, stores nothing in your browser and loads no third-party scripts.
Your location is used only when you choose "Current location", and leaves the browser rounded to
about 1 km. The details are in [PRIVACY.md](PRIVACY.md). To report a vulnerability, see
[SECURITY.md](SECURITY.md).

## Contributing

Bug reports, ideas and pull requests are welcome. Start with [CONTRIBUTING.md](CONTRIBUTING.md); it
lists the few rules that are easy to break. Issues labelled `good first issue` are a good way in.

## Acknowledgements

- Weather data by [Open-Meteo.com](https://open-meteo.com/), licensed under
  [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), from ECMWF, NOAA, DWD, the UK Met
  Office, JMA and Environment Canada.
- Reverse geocoding by [BigDataCloud](https://www.bigdatacloud.com/)'s free client-side API.
- [IBM Plex Sans and IBM Plex Sans Hebrew](https://github.com/IBM/plex), under the SIL Open Font
  License 1.1 ([web/public/fonts/OFL.txt](web/public/fonts/OFL.txt)).

## License

[MIT](LICENSE) © Orad Eldar. Weather data and fonts keep their own licences (above).
