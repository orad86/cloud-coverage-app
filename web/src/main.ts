import './styles.css';

import type { Forecast, Layer } from '../../lib/forecast.ts';
import { localHour } from '../../lib/time.ts';
import { loadForecast } from './api.ts';
import { renderTable, scrollToNow, throughText, type View } from './forecast-view.ts';
import { detectLang, lang, setLang, t, type Lang, type StringKey } from './i18n.ts';
import { currentPosition, LocateError, nameOf } from './locate.ts';
import { createPlaceInput, type Choice } from './place-input.ts';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const form = $<HTMLFormElement>('search');
const input = $<HTMLInputElement>('place');
const send = $<HTMLButtonElement>('send');
const notice = $('notice');
const summary = $('summary');
const results = $('results');
const tableHost = $('table');
const layers = $('layers');

const DAY_KEYS: Record<number, StringKey> = { 1: 'day1', 3: 'day3', 7: 'day7' };

let choice: Choice | null = { kind: 'current' };
let days = 3;
let view: View = 'consensus';
let layer: Layer = 'total';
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

function checked(name: string): string {
  return document.querySelector<HTMLInputElement>(`input[name="${name}"]:checked`)!.value;
}

function setChecked(name: string, value: string) {
  const radio = document.querySelector<HTMLInputElement>(`input[name="${name}"][value="${value}"]`);
  if (radio) radio.checked = true;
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
  $('summary-range').textContent = ` · ${t(DAY_KEYS[days])}`;
  $('legend').textContent = t('legend');
  $('cumulus-note').textContent = t('cumulusNote');
}

function syncUrl() {
  const params = new URLSearchParams(location.search);
  params.set('lang', lang);
  if (forecast) {
    params.set('lat', lat.toFixed(2));
    params.set('lon', lon.toFixed(2));
    params.set('name', placeName);
    params.set('days', String(days));
    params.set('view', view);
  }
  history.replaceState(null, '', `?${params}`);
}

function renderResults(scroll: boolean) {
  if (!forecast) return;
  const now = new Date();
  renderedHour = localHour(now, forecast.timezone);
  $('result-place').textContent = placeName;
  $('result-zone').textContent = forecast.timezone.replace('_', ' ');
  $('summary-place').textContent = placeName;
  $('through').textContent = throughText(forecast);
  $('legend').hidden = view !== 'consensus';
  $('cumulus-note').hidden = view !== 'consensus';
  layers.hidden = view !== 'models';
  renderTable(tableHost, forecast, view, layer, now);
  if (scroll) requestAnimationFrame(() => scrollToNow(tableHost));
}

function setBusy(busy: boolean) {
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
  days = Number(checked('days'));

  try {
    let name: string;
    let data: Forecast;
    if (choice.kind === 'current') {
      const position = await currentPosition();
      lat = position.lat;
      lon = position.lon;
      [name, data] = await Promise.all([
        nameOf(position, lang),
        loadForecast(lat, lon, days, request.signal),
      ]);
    } else {
      ({ lat, lon } = choice.place);
      name = choice.place.name;
      data = await loadForecast(lat, lon, days, request.signal);
    }
    if (request.signal.aborted) return;

    forecast = data;
    placeName = name;
    form.hidden = true;
    summary.hidden = false;
    results.hidden = false;
    results.classList.remove('enter');
    void results.offsetWidth;
    results.classList.add('enter');
    $('summary-range').textContent = ` · ${t(DAY_KEYS[days])}`;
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

$('change').addEventListener('click', () => {
  form.hidden = false;
  summary.hidden = true;
  placeInput.focus();
});

document.querySelectorAll<HTMLInputElement>('input[name="view"]').forEach((radio) =>
  radio.addEventListener('change', () => {
    view = radio.value as View;
    renderResults(true);
    syncUrl();
  }),
);

document.querySelectorAll<HTMLInputElement>('input[name="layer"]').forEach((radio) =>
  radio.addEventListener('change', () => {
    layer = radio.value as Layer;
    renderResults(false);
  }),
);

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
  const startDays = Number(params.get('days'));
  if (DAY_KEYS[startDays]) {
    days = startDays;
    setChecked('days', String(days));
  }
  if (params.get('view') === 'models') {
    view = 'models';
    setChecked('view', 'models');
  }

  const startName = params.get('name');
  const shared = params.has('lat') && params.has('lon') && Number.isFinite(startLat) && Number.isFinite(startLon);
  if (shared && startName) {
    choice = { kind: 'place', place: { id: 0, name: startName, region: '', lat: startLat, lon: startLon } };
    placeInput.setText(startName);
  }

  applyStrings();
  if (shared && startName) void submit();
}

boot();
