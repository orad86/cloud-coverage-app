# Cloud Coverage: Privacy Notice

**Effective date**: 2026-12-08

Cloud Coverage is a public, read-only cloud cover forecast at https://cloud-coverage-app.vercel.app.
It has no accounts and no sign-up. This notice describes the limited data the hosted service
handles. If you run your own copy, you are responsible for your own deployment.

## 1. What we do not collect

- No accounts, names, email addresses or contact details.
- No advertising identifiers, and no third-party analytics or tracking scripts.
- No cookies on the forecast page, and nothing stored in your browser (no local storage).
- No IP addresses or user agents in the usage counts (section 2.3).

## 2. What we do process

### 2.1. The place you look up

When you search for a place, the text you type is sent to `/api/places`, which asks the Open-Meteo
geocoding API for matching places in Israel. When you request a forecast, the place's coordinates,
rounded to two decimals (about 1 km), are sent to `/api/clouds`, which asks the Open-Meteo forecast
API. Neither the query nor the coordinates are stored by the service.

The place name, its coordinates and the page language are added to the page address so you can
bookmark or share the forecast. They stay in your browser unless you share the link.

### 2.2. Your current location

Only if you choose **Current location**, the page asks your browser for your position. You can
decline, and every other feature works without it. The position is rounded to two decimals (about
1 km) in your browser and then:

- sent to `/api/clouds` for the forecast, as in section 2.1, and
- sent from your browser to [BigDataCloud](https://www.bigdatacloud.com/)'s free client-side reverse
  geocoding API to name the nearest town. BigDataCloud's own privacy policy applies to that request.
  If it fails, the page shows the coordinates instead.

Your precise position never leaves your browser, and the service does not store either value.

### 2.3. Anonymous usage counts

Each forecast lookup increments counters in Upstash Redis, kept for 400 days:

- the hour of the lookup in Israel time, and
- the city derived from the request's IP address by Vercel's geolocation (or "Unknown").

Requests from bots and scripts go to a separate counter. The IP address, user agent and any other
identifier are never stored, so the counts cannot be linked to a person or a device. They are shown
only on a private dashboard used by the maintainer.

### 2.4. Hosting logs

The hosting platform, Vercel, keeps standard request logs (IP address, user agent, method, path,
status, timing) to operate and debug the service, under Vercel's retention policy. The service's own
log lines record failures and their reasons. Admin sign-in attempts are logged with the IP address
truncated to its network (/24 for IPv4, /64 for IPv6).

### 2.5. The admin sign-in

The `/admin` dashboard is for the maintainer only. Signing in sets one session cookie, scoped to
`/admin`, valid for 8 hours. To limit password guessing, the full IP address of a sign-in attempt is
held in Redis for 60 seconds and then deleted. Visitors to the forecast page are never affected.

## 3. Third parties

| Service | What it receives | Why |
|---|---|---|
| [Vercel](https://vercel.com/legal/privacy-policy) | Every request | Hosting |
| [Open-Meteo](https://open-meteo.com/en/terms) | Search text; coordinates rounded to ~1 km (from our server, not your browser) | Place search and forecasts |
| [BigDataCloud](https://www.bigdatacloud.com/privacy) | Coordinates rounded to ~1 km, from your browser, only with "Current location" | Naming your location |
| [Upstash](https://upstash.com/privacy) | Hour and city counters; a sign-in IP for 60 seconds | Usage counts and the sign-in limit |

## 4. Changes

Changes to this notice are made in this file, and its history is public in the repository.

## 5. Contact

Questions about this notice: open an issue at
https://github.com/orad86/cloud-coverage-app/issues.
