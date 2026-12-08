import './styles.css';

import type { Forecast } from '../../lib/forecast.ts';
import { localHour } from '../../lib/time.ts';
import { loadForecast } from './api.ts';
import { renderTable, scrollToNow, throughText } from './forecast-view.ts';
import { detectLang, lang, setLang, t, type Lang, type StringKey } from './i18n.ts';
import { disc } from './disc.ts';
import { currentPosition, LocateError, nameOf } from './locate.ts';
import { createPlaceInput, type Choice } from './place-input.ts';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const form = $<HTMLFormElement>('search');
const input = $<HTMLInputElement>('place');
const send = $<HTMLButtonElement>('send');
const notice = $('notice');
const results = $('results');
const tableHost = $('table');
const jump = $<HTMLButtonElement>('jump');
const loading = $('loading');

let choice: Choice | null = { kind: 'current' };
let forecast: Forecast | null = null;
let lat = 0;
let lon = 0;
let placeName = '';
let renderedHour = '';
let pending: AbortController | undefined;

const placeInput = createPlaceInput({
  input,
  list: $<HTMLUListElement>('place-list'),
  onSelect: (picked) => {
    choice = picked;
    showNotice('');
  },
  onEdit: () => {
    choice = null;
  },
});

function showNotice(message: string) {
  notice.textContent = message;
}

function applyStrings() {
  document.querySelectorAll<HTMLElement>('[data-i18n]').forEach((node) => {
    node.textContent = t(node.dataset.i18n as StringKey);
  });
  document.querySelectorAll<HTMLElement>('[data-i18n-aria]').forEach((node) => {
    node.setAttribute('aria-label', t(node.dataset.i18nAria as StringKey));
  });
  input.placeholder = t('placeholder');
  document.querySelectorAll<HTMLButtonElement>('[data-lang]').forEach((button) => {
    button.setAttribute('aria-pressed', String(button.dataset.lang === lang));
  });
  if (choice?.kind === 'current') placeInput.setText(t('currentLocation'));
  $('credit').textContent = t('credit');
  $('legend').textContent = t('legend');
  jump.textContent = t('jumpNow');
}

function syncUrl() {
  const params = new URLSearchParams(location.search);
  params.set('lang', lang);
  if (forecast) {
    params.set('lat', lat.toFixed(2));
    params.set('lon', lon.toFixed(2));
    params.set('name', placeName);
  }
  history.replaceState(null, '', `?${params}`);
}

function renderResults(scroll: boolean) {
  if (!forecast) return;
  const now = new Date();
  renderedHour = localHour(now, forecast.timezone);
  $('result-place').textContent = placeName;
  $('result-meta').textContent = `${forecast.timezone.replaceAll('_', ' ')} · ${throughText(forecast)}`;
  renderTable(tableHost, forecast, now);
  watchNow();
  if (scroll) requestAnimationFrame(() => scrollToNow(tableHost));
}

let nowObserver: IntersectionObserver | undefined;

/** Offers a way back to the current hour whenever its row is scrolled out of view. */
function watchNow() {
  nowObserver?.disconnect();
  jump.hidden = true;
  const row = tableHost.querySelector('tr.now');
  if (!row) return;
  nowObserver = new IntersectionObserver(
    ([entry]) => {
      jump.hidden = entry.isIntersecting;
      jump.dataset.direction = entry.boundingClientRect.top < 0 ? 'up' : 'down';
    },
    { rootMargin: '-96px 0px 0px 0px' },
  );
  nowObserver.observe(row);
}

function setBusy(busy: boolean) {
  loading.hidden = !busy;
  send.disabled = busy;
  send.textContent = busy ? t('sending') : t('send');
  form.setAttribute('aria-busy', String(busy));
}

async function submit() {
  if (!choice) {
    showNotice(t('pickPlace'));
    placeInput.focus();
    return;
  }

  pending?.abort();
  const request = (pending = new AbortController());
  showNotice('');
  setBusy(true);

  try {
    let name: string;
    let data: Forecast;
    if (choice.kind === 'current') {
      const position = await currentPosition();
      lat = position.lat;
      lon = position.lon;
      [name, data] = await Promise.all([
        nameOf(position, lang),
        loadForecast(lat, lon, request.signal),
      ]);
    } else {
      ({ lat, lon } = choice.place);
      name = choice.place.name;
      data = await loadForecast(lat, lon, request.signal);
    }
    if (request.signal.aborted) return;

    forecast = data;
    placeName = name;
    form.hidden = true;
    results.hidden = false;
    results.classList.remove('enter');
    void results.offsetWidth;
    results.classList.add('enter');
    renderResults(true);
    syncUrl();
  } catch (error) {
    if ((error as Error).name === 'AbortError') return;
    if (error instanceof LocateError) {
      showNotice(t(error.reason === 'denied' ? 'permissionDenied' : 'locationFailed'));
      placeInput.focus();
    } else {
      showNotice(t('forecastFailed'));
    }
  } finally {
    if (pending === request) setBusy(false);
  }
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  void submit();
});

jump.addEventListener('click', () => scrollToNow(tableHost, true));

$('change').addEventListener('click', () => {
  form.hidden = false;
  placeInput.focus();
});

document.querySelectorAll<HTMLButtonElement>('[data-lang]').forEach((button) =>
  button.addEventListener('click', () => {
    setLang(button.dataset.lang as Lang);
    applyStrings();
    placeInput.refresh();
    renderResults(false);
    syncUrl();
  }),
);

// Keep the "Now" row honest if the page stays open past the top of the hour.
setInterval(() => {
  if (forecast && localHour(new Date(), forecast.timezone) !== renderedHour) renderResults(false);
}, 60_000);

function boot() {
  const params = new URLSearchParams(location.search);
  setLang(detectLang(params.get('lang')));

  const startLat = Number(params.get('lat'));
  const startLon = Number(params.get('lon'));
  const startName = params.get('name');
  const shared = params.has('lat') && params.has('lon') && Number.isFinite(startLat) && Number.isFinite(startLon);
  if (shared && startName) {
    choice = { kind: 'place', place: { id: 0, name: startName, region: '', lat: startLat, lon: startLon } };
    placeInput.setText(startName);
  }

  applyStrings();
  if (shared && startName) void submit();
}

$('mark').replaceChildren(disc(62));
$('key-discs').replaceChildren(...[0, 25, 50, 75, 100].map(disc));

boot();
