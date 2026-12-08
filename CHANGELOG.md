# Changelog

All notable changes to this project will be documented here. Format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project adheres to
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.1.13] - 2026-12-08

### Changed

- **Dependencies.** `vite` 8.4.1, `vitest` 5.1.2, `@vercel/functions` 3.12.1 and `@types/node`
  26.6.11 (#32). CI uses `actions/checkout` and `actions/setup-node` v7 (#30, #31). Refs #33.

## [0.1.12] - 2026-12-08

First public release.

### Added

- **MIT license**, plus `CONTRIBUTING.md`, `SECURITY.md` (private reporting through GitHub),
  `CODE_OF_CONDUCT.md` (Contributor Covenant 2.1) and `PRIVACY.md` for the hosted service.
- **CI** on every pull request: lint, typecheck, test, build, plus an advisory `npm audit`.
  Dependabot for npm and GitHub Actions, issue forms, a pull request template and CODEOWNERS.
- **`docs/ARCHITECTURE.md`** explains the request flow, time handling, languages, usage stats and
  the dev server.
- **Favicon and link previews.** An SVG favicon (the sky-disc mark), `theme-color`, and Open
  Graph / Twitter card tags with a preview image.
- `.nvmrc`, `.editorconfig`, and a commented `.env.example` in which every variable is optional.

### Changed

- **One name, Cloud Coverage**, in English everywhere: the page heading and title, the README and
  the dashboard. The Hebrew name stays כיסוי עננים.
- **README rewritten** with screenshots, a quick start, a commands table and a "Not for flight
  planning" disclaimer.
- `CLAUDE.md` (local agent guidance) is no longer tracked. Its rules live in `CONTRIBUTING.md` and
  `docs/ARCHITECTURE.md`. Refs #28.

### Fixed

- **"Jump to now" was cut off in Hebrew.** `inset-inline-start: 50%` with `translate: -50%` pushed
  the button off the left edge in right-to-left layout. It is now centred with logical insets in
  both directions.
- **The IBM Plex fonts shipped without their licence.** The SIL Open Font License requires the
  licence text to travel with the font files; it is now in `web/public/fonts/OFL.txt`.

## [0.1.11] - 2026-12-08

### Security

- **Only coarse coordinates go to BigDataCloud.** "Current location" sent the full-precision position
  to the reverse geocoder. It now sends the same two-decimal (about 1 km) grid point that
  `/api/clouds` receives.
- **The admin login limit can't be dodged with a forged header.** The per-IP limit fell back to the
  client-controlled `x-forwarded-for`. It now uses only Vercel's verified client IP.
- **Security headers.** A strict Content-Security-Policy for the page, a no-script policy for
  `/admin`, plus `X-Content-Type-Options`, `Referrer-Policy` and `X-Frame-Options`.

### Fixed

- **Upstream failures are logged.** `/api/clouds` and `/api/places` answered a silent 502; they
  now log one JSON line with the reason.
- **Tests no longer read `.env*`.** A local `OPEN_METEO_API_KEY` made a test fail.
- **The dev server no longer hangs** when a handler throws; it answers 500.
- Time zone names with more than one underscore are shown with spaces throughout.

### Changed

- **ESLint** (flat config, `typescript-eslint`) runs as `npm run lint`. TypeScript is pinned to 6.0
  until `typescript-eslint` supports 7 (#26). `rewriteRelativeImportExtensions` keeps Vercel's
  function build working with the `.ts` import specifiers. Refs #25.

## [0.1.0] – [0.1.10] - 2026-12-01

Before the public release: the multi-model cloud cover page, sky discs with the median and per-model
values together, a fixed seven-day table, English and Hebrew with light and dark themes, place search
and current location, a touch-screen fix for picking a place, and the optional `/admin` usage
dashboard.

[Unreleased]: https://github.com/orad86/cloud-coverage-app/compare/v0.1.13...HEAD
[0.1.13]: https://github.com/orad86/cloud-coverage-app/compare/v0.1.12...v0.1.13
[0.1.12]: https://github.com/orad86/cloud-coverage-app/releases/tag/v0.1.12
