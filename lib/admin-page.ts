import { STATS_TZ, type UsageSummary } from './stats.ts';
import { wallClock } from './time.ts';

// Server-built HTML for /admin. No client JS: charts are CSS boxes with native `title` tooltips,
// and every chart has a table or list fallback. English only; logical properties throughout.
// The colour tokens in STYLE copy web/src/styles.css, which is the source of truth: change both.

export const RANGES = [7, 30, 90] as const;
export type Range = (typeof RANGES)[number];

export function parseRange(value: string | null): Range {
  const n = Number(value);
  return (RANGES as readonly number[]).includes(n) ? (n as Range) : 30;
}

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

const fmtInt = new Intl.NumberFormat('en-GB');
const n = (value: number) => fmtInt.format(value);
const plural = (value: number, word: string) => `${n(value)} ${word}${value === 1 ? '' : 's'}`;

const dayLabel = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const label = (date: string) => dayLabel.format(wallClock(`${date}T00:00`));
const asOf = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: STATS_TZ });
const clock = new Intl.DateTimeFormat('en-GB', { timeStyle: 'short', timeZone: STATS_TZ, hourCycle: 'h23' });

const STYLE = `
@font-face { font-family: 'IBM Plex Sans'; font-weight: 400; font-display: swap; src: url('/fonts/plex-sans-latin-400.woff2') format('woff2'); }
@font-face { font-family: 'IBM Plex Sans'; font-weight: 600; font-display: swap; src: url('/fonts/plex-sans-latin-600.woff2') format('woff2'); }
@font-face { font-family: 'IBM Plex Sans Hebrew'; font-weight: 400; font-display: swap; src: url('/fonts/plex-sans-hebrew-400.woff2') format('woff2'); }
:root {
  --paper: #f3f1ec; --surface: #fbfaf7; --ink: #171a1d; --muted: #666d75; --line: #dcd8cf;
  --accent: #0a58c9; --accent-ink: #ffffff; --danger: #b3261e;
  --track: color-mix(in oklab, var(--ink) 6%, transparent); --radius: 8px;
  color-scheme: light dark;
  font: 15px/1.45 'IBM Plex Sans', 'IBM Plex Sans Hebrew', system-ui, sans-serif;
  color: var(--ink); background: var(--paper);
}
@media (prefers-color-scheme: dark) {
  :root {
    --paper: #101316; --surface: #171b1f; --ink: #e8e6e1; --muted: #8d949c; --line: #2a3037;
    --accent: #6aa6ff; --accent-ink: #0b1220; --danger: #ff8a80;
  }
}
* { box-sizing: border-box; }
body { margin: 0; background: var(--paper); }
.num { font-variant-numeric: tabular-nums; }
.muted { color: var(--muted); }
.small { font-size: 12px; }
.bar { position: sticky; inset-block-start: 0; z-index: 1; display: flex; align-items: center; justify-content: space-between;
  gap: 12px; padding: 10px 16px; background: var(--surface); border-block-end: 1px solid var(--line); }
.bar h1 { margin: 0; font-size: 15px; font-weight: 600; }
.bar h1 span { color: var(--muted); font-weight: 400; }
button, .pill { font: inherit; font-size: 13px; color: var(--ink); background: transparent; border: 1px solid var(--line);
  border-radius: 999px; padding: 4px 12px; cursor: pointer; text-decoration: none; }
button:hover, .pill:hover { border-color: var(--muted); }
.pill[aria-current='page'] { background: var(--ink); color: var(--paper); border-color: var(--ink); }
main { max-inline-size: 60rem; margin-inline: auto; padding: 16px 16px 48px; }
.head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; margin-block-end: 16px; }
.ranges { display: flex; gap: 6px; }
.banner { padding: 10px 14px; margin-block-end: 16px; border-radius: var(--radius);
  background: color-mix(in oklab, var(--danger) 12%, var(--surface)); color: var(--danger); }
.kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(13rem, 1fr)); gap: 12px; }
.panel { background: var(--surface); border: 1px solid var(--line); border-radius: var(--radius); padding: 14px 16px; }
main > section + section { margin-block-start: 12px; }
.label { margin: 0 0 10px; font-size: 11px; font-weight: 600; letter-spacing: 0.06em; text-transform: uppercase; color: var(--muted); }
.kpi .value { font-size: 30px; font-weight: 600; line-height: 1.1; }
.kpi .sub { margin-block-start: 4px; font-size: 13px; color: var(--muted); }
.up { color: #1a7f37; } .down { color: var(--danger); }
@media (prefers-color-scheme: dark) { .up { color: #57d37a; } }

.chart { display: flex; gap: 8px; }
.yaxis { position: relative; inline-size: 2.5rem; flex: none; font-size: 11px; color: var(--muted); }
.yaxis span { position: absolute; inset-inline-end: 0; transform: translateY(-50%); }
.plot { position: relative; flex: 1; min-inline-size: 0; }
.grid-line { position: absolute; inset-inline: 0; border-block-start: 1px solid var(--line); }
.cols { position: relative; display: flex; align-items: flex-end; gap: 1px; block-size: 100%; }
.col { flex: 1; min-inline-size: 0; block-size: 100%; display: flex; align-items: flex-end; }
.col:hover { background: var(--track); }
.col i { display: block; inline-size: 100%; background: var(--accent); border-start-start-radius: 2px; border-start-end-radius: 2px; }
.xaxis { display: flex; justify-content: space-between; margin-block-start: 6px; font-size: 11px; color: var(--muted); }
details { margin-block-start: 16px; font-size: 13px; }
summary { cursor: pointer; color: var(--muted); }
.scroll { max-block-size: 16rem; overflow: auto; margin-block-start: 8px; }
table { inline-size: 100%; border-collapse: collapse; }
th, td { padding: 4px 0; border-block-end: 1px solid var(--line); text-align: start; }
th { font-weight: 400; color: var(--muted); }
th:last-child, td:last-child { text-align: end; }

.heat { display: grid; grid-template-columns: 2.5rem repeat(24, minmax(0, 1fr)); gap: 2px; font-size: 11px; color: var(--muted); }
.heat .cell { aspect-ratio: 1; border-radius: 2px; }
.heat .h { text-align: start; white-space: nowrap; }
.legend { display: flex; align-items: center; gap: 4px; margin-block-start: 10px; font-size: 11px; color: var(--muted); }
.legend .cell { inline-size: 12px; block-size: 12px; border-radius: 2px; }

.rows { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; }
.row { position: relative; display: flex; justify-content: space-between; gap: 12px; padding: 4px 8px; font-size: 14px; border-radius: 4px; overflow: hidden; }
.row .fill { position: absolute; inset-block: 0; inset-inline-start: 0; background: color-mix(in oklab, var(--accent) 16%, transparent); }
.row span { position: relative; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.row .count { flex: none; }
.empty { margin: 0; color: var(--muted); font-size: 14px; }
.note { margin-block-start: 24px; font-size: 12px; color: var(--muted); }

.login { max-inline-size: 22rem; margin: 12vh auto 0; padding: 0 16px; }
.login form { display: grid; gap: 12px; }
.login label { display: grid; gap: 4px; font-size: 13px; color: var(--muted); }
.login input { font: inherit; color: var(--ink); background: var(--paper); border: 1px solid var(--line); border-radius: 6px; padding: 8px 10px; }
.login input:focus-visible, button:focus-visible, .pill:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.login button { justify-self: start; background: var(--accent); color: var(--accent-ink); border-color: var(--accent); padding: 6px 16px; }
.error { margin: 0; color: var(--danger); font-size: 14px; }
`;

function layout(title: string, body: string): string {
  return `<!doctype html>
<html lang="en" dir="ltr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>${escapeHtml(title)}</title>
<style>${STYLE}</style>
</head>
<body>
${body}
</body>
</html>`;
}

export function loginPage(error?: string): string {
  return layout(
    'Sign in · Cloud Coverage usage',
    `<main class="login">
  <section class="panel">
    <p class="label">Cloud Coverage · Usage</p>
    <form method="post" action="/admin/login">
      <label>Username <input name="username" autocomplete="username" required autofocus></label>
      <label>Password <input name="password" type="password" autocomplete="current-password" required></label>
      ${error ? `<p class="error" role="alert">${escapeHtml(error)}</p>` : ''}
      <button type="submit">Sign in</button>
    </form>
  </section>
</main>`,
  );
}

// A round axis maximum: 1, 2, 2.5, 5 x 10^n.
export function niceMax(value: number): number {
  if (value <= 4) return 4;
  const pow = 10 ** Math.floor(Math.log10(value));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * pow >= value) return m * pow;
  return 10 * pow;
}

function kpi(title: string, value: string, sub: string): string {
  return `<div class="panel kpi"><p class="label">${title}</p><div class="value num">${value}</div><div class="sub">${sub}</div></div>`;
}

function change(s: UsageSummary, range: Range): string {
  if (s.changePct === null) return `No forecasts in the previous ${range} days`;
  const pct = Math.round(s.changePct);
  const cls = pct > 0 ? 'up' : pct < 0 ? 'down' : '';
  const arrow = pct > 0 ? '↑' : pct < 0 ? '↓' : '→';
  return `<span class="${cls}">${arrow} ${Math.abs(pct)}%</span> vs previous ${range} days (${n(s.prevTotal)})`;
}

function dailyChart(s: UsageSummary): string {
  const H = 180;
  const max = niceMax(Math.max(0, ...s.daily.map((d) => d.total)));
  const ticks = [max, max / 2, 0];
  const pos = (t: number) => `${(1 - t / max) * 100}%`;
  const first = s.daily[0]?.date;
  const mid = s.daily[Math.floor((s.daily.length - 1) / 2)]?.date;
  const last = s.daily.at(-1)?.date;
  const rows = [...s.daily]
    .reverse()
    .map((d) => `<tr><td>${d.date}</td><td>${n(d.total)}</td></tr>`)
    .join('');
  return `<div class="chart">
  <div class="yaxis num" style="block-size:${H}px" aria-hidden="true">${ticks.map((t) => `<span style="inset-block-start:${pos(t)}">${n(t)}</span>`).join('')}</div>
  <div class="plot">
    <div style="position:relative;block-size:${H}px">
      ${ticks.map((t) => `<div class="grid-line" style="inset-block-start:${pos(t)}" aria-hidden="true"></div>`).join('')}
      <div class="cols" role="img" aria-label="Forecasts per day">
        ${s.daily.map((d) => `<div class="col" title="${label(d.date)}: ${plural(d.total, 'forecast')}"><i style="block-size:${(d.total / max) * 100}%"></i></div>`).join('')}
      </div>
    </div>
    <div class="xaxis" aria-hidden="true"><span>${first ? label(first) : ''}</span><span>${mid ? label(mid) : ''}</span><span>${last ? label(last) : ''}</span></div>
  </div>
</div>
<details><summary>Show as table</summary><div class="scroll"><table class="num"><thead><tr><th>Date</th><th>Forecasts</th></tr></thead><tbody>${rows}</tbody></table></div></details>`;
}

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const STEPS = [18, 36, 56, 78, 100];
const pad = (h: number) => String(h).padStart(2, '0');

function cellColor(value: number, max: number): string {
  if (value === 0 || max === 0) return 'var(--track)';
  const step = STEPS[Math.min(STEPS.length - 1, Math.floor((value / max) * STEPS.length))];
  return `color-mix(in oklab, var(--accent) ${step}%, var(--surface))`;
}

function heatmap(s: UsageSummary): string {
  const hours = Array.from({ length: 24 }, (_, h) => `<span class="h">${h % 6 === 0 ? pad(h) : ''}</span>`).join('');
  const rows = DAYS.map(
    (day, wd) =>
      `<span>${day}</span>` +
      s.heat[wd]
        .map((v, h) => `<span class="cell" style="background:${cellColor(v, s.heatMax)}" title="${day} ${pad(h)}:00 · ${plural(v, 'forecast')}"></span>`)
        .join(''),
  ).join('');
  const legend = [0, ...STEPS.map((_, i) => ((i + 1) / STEPS.length) * s.heatMax)]
    .map((v) => `<span class="cell" style="background:${cellColor(Math.min(v, s.heatMax), s.heatMax)}"></span>`)
    .join('');
  return `<div class="heat" role="img" aria-label="Forecasts by weekday and hour, Israel time"><span></span>${hours}${rows}</div>
<div class="legend" aria-hidden="true">Fewer ${legend} More</div>`;
}

function cityList(s: UsageSummary): string {
  if (s.total === 0) return '<p class="empty">No forecasts in this range.</p>';
  const items = [...s.cities, ...(s.otherCities > 0 ? [{ name: 'Other', count: s.otherCities }] : [])];
  const max = Math.max(...items.map((c) => c.count));
  return `<ul class="rows">${items
    .map((c) => {
      const pct = Math.round((c.count / s.total) * 100);
      return `<li class="row"><div class="fill" style="inline-size:${(c.count / max) * 100}%"></div><span>${escapeHtml(c.name)}</span><span class="count num muted">${n(c.count)} · ${pct}%</span></li>`;
    })
    .join('')}</ul>`;
}

export function dashboardPage(s: UsageSummary | null, range: Range, now: Date): string {
  const ranges = RANGES.map(
    (r) => `<a class="pill" href="/admin?range=${r}"${r === range ? ' aria-current="page"' : ''}>${r}d</a>`,
  ).join('');
  const body = s
    ? `<section class="kpis">
  ${kpi(`Forecasts · last ${range} days`, n(s.total), change(s, range))}
  ${kpi('Forecasts · today', n(s.today), `so far, by ${clock.format(now)}`)}
  ${kpi('Bot requests', n(s.bots), `last ${range} days · not counted as forecasts`)}
</section>
<section class="panel"><p class="label">Forecasts per day</p>${dailyChart(s)}</section>
<section class="panel"><p class="label">Weekday × hour</p>${heatmap(s)}</section>
<section class="panel"><p class="label">Top cities</p>${cityList(s)}</section>`
    : '<div class="banner" role="alert">Stats unavailable: Redis is not configured or could not be read.</div>';

  return layout(
    'Usage · Cloud Coverage',
    `<header class="bar">
  <h1>Cloud Coverage <span>· Usage</span></h1>
  <form method="post" action="/admin/logout"><button type="submit">Log out</button></form>
</header>
<main>
  <div class="head">
    <span class="muted small">Israel time · as of ${asOf.format(now)}</span>
    <nav class="ranges" aria-label="Range">${ranges}</nav>
  </div>
  ${body}
  <p class="note">One forecast is one /api/clouds lookup (a search, a locate, or an opened link). Counted at the edge before the CDN cache. Only the hour and the city from IP geolocation are kept; no IPs, user agents or identifiers are stored.</p>
</main>`,
  );
}
