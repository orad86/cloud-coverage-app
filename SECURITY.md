# Security policy

## Reporting a vulnerability

Please do not open a public issue for a security problem.

Use GitHub's private reporting: on the repository page open **Security**, then **Report a
vulnerability**. If that button is not available, open an issue titled "Security contact request"
with no details, and a maintainer will arrange a private channel.

Include what you found, how to reproduce it, and what you think the impact is. You will get an
acknowledgement within 7 days. Fixes for confirmed issues are prioritised over feature work, and you
will be credited in the [changelog](CHANGELOG.md) unless you prefer otherwise.

## Supported versions

Only the latest release on `main` (see `version` in [package.json](package.json)) is supported. The
deployment at https://cloud-coverage-app.vercel.app always runs it.

## Scope

In scope:
- The forecast page and its API (`/api/clouds`, `/api/places`).
- The usage dashboard (`/admin`, `/admin/login`, `/admin/logout`) and the usage middleware.
- The build tooling, the dev server in `vite.config.ts` and the CI workflows in this repository.

Out of scope:
- Open-Meteo, BigDataCloud, Upstash and Vercel themselves. Report findings there to those services.
- Denial of service by sheer volume, and missing hardening that has no demonstrated impact.
- `/api/clouds` and `/api/places` answering for any coordinates or query. They are public,
  read-only proxies by design; CDN caching limits what reaches Open-Meteo.

## What this project does to stay safe

- No user accounts and no per-user data. Usage counts are anonymous per-hour and per-city totals;
  no IP, user agent or identifier is stored (see [PRIVACY.md](PRIVACY.md)).
- `/admin` is configured only through environment variables and answers 404 when any is missing.
  There are no default credentials anywhere in the repository.
- Admin login compares SHA-256 digests in constant time, is limited to five attempts a minute per
  client IP (and refuses logins if that limit can't be checked), and issues an HMAC-signed, 8-hour
  cookie that is `HttpOnly`, `Secure`, `SameSite=Strict` and scoped to `/admin`.
- Every response carries a strict Content-Security-Policy, `X-Content-Type-Options: nosniff`,
  `Referrer-Policy` and `X-Frame-Options: DENY`. The page loads no third-party scripts, styles or
  fonts.
- Location leaves the browser only when you choose "Current location", rounded to about 1 km.
- `.env*` files are gitignored, and CI runs with a read-only token.

## If you find a secret in the repository

Report it privately as above, even if it looks expired. Do not use it.
