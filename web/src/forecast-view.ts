import type { Forecast, Hour, Layer, Model, Spread } from '../../lib/forecast.ts';
import { findNowIndex } from '../../lib/time.ts';
import { formatDay, formatDayTime, formatHeightRange, t } from './i18n.ts';

export type View = 'consensus' | 'models';

const MODEL_LABELS: Record<Model, string> = {
  ecmwf_ifs: 'ECMWF',
  gfs_seamless: 'GFS',
  icon_seamless: 'ICON',
  ukmo_seamless: 'UKMO',
  jma_seamless: 'JMA',
  gem_seamless: 'GEM',
};

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className = '',
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function cover(spread: Spread): HTMLTableCellElement {
  const cell = el('td', 'cell');
  const bar = el('span', 'bar');
  const band = el('i', 'band');
  const fill = el('i', 'fill');
  band.style.setProperty('--min', String(spread.min));
  band.style.setProperty('--max', String(spread.max));
  fill.style.setProperty('--med', String(spread.med));
  bar.append(band, fill);
  cell.title = `${spread.med}% (${spread.min}–${spread.max}%)`;
  cell.append(bar, el('span', 'sr', `${spread.med}%`));
  return cell;
}

function cumulusCell(hour: Hour): HTMLTableCellElement {
  const cell = el('td', 'cell cumulus');
  if (!hour.cumulus) {
    cell.append(el('span', 'none', '—'));
  } else {
    const [first, second] = formatHeightRange(hour.cumulus.base, hour.cumulus.top).split('–');
    cell.append(`${first}–`, document.createElement('wbr'), second);
  }
  return cell;
}

function headerRow(labels: string[]): HTMLTableRowElement {
  const row = el('tr');
  labels.forEach((label, i) => {
    const th = el('th', i === 0 ? 'time' : 'col', label);
    th.scope = 'col';
    row.append(th);
  });
  return row;
}

function timeCell(time: string, isNow: boolean): HTMLTableCellElement {
  const cell = el('th', 'time');
  cell.scope = 'row';
  cell.append(el('span', 'clock', time.slice(11, 16)));
  if (isNow) cell.append(el('span', 'now-tag', t('now')));
  return cell;
}

function modelCell(value: number): HTMLTableCellElement {
  const cell = el('td', 'heat');
  cell.style.setProperty('--v', String(value));
  cell.title = `${value}%`;
  cell.append(el('span', 'sr', `${value}%`));
  return cell;
}

export function renderTable(
  container: HTMLElement,
  forecast: Forecast,
  view: View,
  layer: Layer,
  instant: Date,
): void {
  const byModel = view === 'models';
  const columns = byModel ? 1 + forecast.models.length : 6;
  const nowIndex = findNowIndex(
    forecast.hours.map((h) => h.time),
    instant,
    forecast.timezone,
  );

  const table = el('table', byModel ? 'grid grid-models' : 'grid grid-consensus');
  const head = el('thead');
  head.append(
    headerRow(
      byModel
        ? [t('time'), ...forecast.models.map((m) => MODEL_LABELS[m])]
        : [t('time'), t('low'), t('mid'), t('high'), t('total'), t('cumulus')],
    ),
  );

  const body = el('tbody');
  let day = '';
  forecast.hours.forEach((hour, i) => {
    if (hour.time.slice(0, 10) !== day) {
      day = hour.time.slice(0, 10);
      const dayRow = el('tr', 'day');
      const th = el('th', '', formatDay(hour.time));
      th.colSpan = columns;
      th.scope = 'colgroup';
      dayRow.append(th);
      body.append(dayRow);
    }
    const row = el('tr');
    if (i < nowIndex) row.classList.add('past');
    if (i === nowIndex) {
      row.classList.add('now');
      row.setAttribute('aria-current', 'time');
    }
    row.append(timeCell(hour.time, i === nowIndex));
    if (byModel) {
      row.append(...hour[layer].byModel.map(modelCell));
    } else {
      row.append(cover(hour.low), cover(hour.mid), cover(hour.high), cover(hour.total), cumulusCell(hour));
    }
    body.append(row);
  });

  table.append(head, body);
  container.replaceChildren(table);
}

export function scrollToNow(container: HTMLElement): void {
  container.querySelector('tr.now')?.scrollIntoView({ block: 'center' });
}

export function throughText(forecast: Forecast): string {
  return `${t('through')} ${formatDayTime(forecast.through)}`;
}
