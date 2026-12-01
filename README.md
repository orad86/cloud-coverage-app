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
- **Cumulus · ICON** is convective cloud base and top, shown in feet to the nearest 100. Only ICON provides it; Open-Meteo's
  general `cloud_base` and `cloud_top` are empty for every model here. Open-Meteo doesn't say
  whether the heights are above ground or sea level, so the page doesn't either.

Place search uses the Open-Meteo geocoding API, limited to Israel. "Current location" is
named with BigDataCloud's client-side reverse geocoding, falling back to coordinates.

The free Open-Meteo API is for non-commercial use. Set `OPEN_METEO_API_KEY` to use their
commercial hosts instead.

## Run it

```sh
npm install
npm run dev        # http://localhost:5173, API handlers included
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

## Deploying

Deployed on Vercel: `api/` becomes serverless functions and `vite build` produces the static
page in `dist/`. Import the repository in Vercel and add `OPEN_METEO_API_KEY` only if you have
a paid key.

Fonts are IBM Plex Sans and IBM Plex Sans Hebrew (SIL Open Font License 1.1), self-hosted in
`web/public/fonts`.
