import { searchPlaces, type Place } from './api.ts';
import { lang, t } from './i18n.ts';

export type Choice = { kind: 'current' } | { kind: 'place'; place: Place };

interface Options {
  input: HTMLInputElement;
  list: HTMLUListElement;
  onSelect: (choice: Choice) => void;
  /** The user typed over the current selection. */
  onEdit: () => void;
}

interface Row {
  label: string;
  detail: string;
  choice: Choice;
}

const DEBOUNCE_MS = 200;

export function createPlaceInput({ input, list, onSelect, onEdit }: Options) {
  let places: Place[] = [];
  let status: 'idle' | 'loading' | 'empty' = 'idle';
  let active = -1;
  let timer: number | undefined;
  let closeTimer: number | undefined;
  let request: AbortController | undefined;

  const rows = (): Row[] => [
    { label: t('useCurrent'), detail: '', choice: { kind: 'current' } },
    ...places.map((place): Row => ({ label: place.name, detail: place.region, choice: { kind: 'place', place } })),
  ];

  function isOpen() {
    return !list.hidden;
  }

  function render() {
    const items = rows();
    list.replaceChildren(
      ...items.map((row, i) => {
        const li = document.createElement('li');
        li.id = `place-option-${i}`;
        li.role = 'option';
        li.ariaSelected = String(i === active);
        li.className = i === 0 ? 'option option-current' : 'option';
        const name = document.createElement('span');
        name.className = 'option-name';
        name.dir = 'auto';
        name.textContent = row.label;
        li.append(name);
        if (row.detail) {
          const detail = document.createElement('span');
          detail.className = 'option-detail';
          detail.dir = 'auto';
          detail.textContent = row.detail;
          li.append(detail);
        }
        li.addEventListener('click', () => choose(row));
        return li;
      }),
    );
    if (status !== 'idle') {
      const note = document.createElement('li');
      note.role = 'presentation';
      note.className = 'option-note';
      note.textContent = status === 'loading' ? t('searching') : t('noPlaces');
      list.append(note);
    }
    input.setAttribute('aria-activedescendant', active >= 0 ? `place-option-${active}` : '');
  }

  function open() {
    list.hidden = false;
    input.setAttribute('aria-expanded', 'true');
    render();
  }

  function close() {
    list.hidden = true;
    active = -1;
    input.setAttribute('aria-expanded', 'false');
    input.removeAttribute('aria-activedescendant');
  }

  function choose(row: Row) {
    clearTimeout(closeTimer);
    input.value = row.choice.kind === 'current' ? t('currentLocation') : row.label;
    close();
    onSelect(row.choice);
    // Put the on-screen keyboard away so the Send button is visible.
    if (matchMedia('(pointer: coarse)').matches) input.blur();
  }

  async function search(query: string) {
    request?.abort();
    request = new AbortController();
    status = 'loading';
    render();
    try {
      places = await searchPlaces(query, lang, request.signal);
      status = places.length ? 'idle' : 'empty';
    } catch (error) {
      if ((error as Error).name === 'AbortError') return;
      places = [];
      status = 'empty';
    }
    active = -1;
    render();
  }

  input.addEventListener('input', () => {
    onEdit();
    clearTimeout(timer);
    request?.abort();
    const query = input.value.trim();
    if (query.length < 2) {
      places = [];
      status = 'idle';
    } else {
      status = 'loading';
      timer = window.setTimeout(() => search(query), DEBOUNCE_MS);
    }
    active = -1;
    open();
  });

  input.addEventListener('focus', () => {
    clearTimeout(closeTimer);
    input.select();
    open();
  });

  // Touch screens blur the input as soon as a finger lands on an option. Closing
  // straight away would remove the option before the tap completes.
  input.addEventListener('blur', () => {
    closeTimer = window.setTimeout(close, 250);
  });

  // Keep focus in the input while an option is pressed with a mouse.
  list.addEventListener('pointerdown', (event) => event.preventDefault());
  list.addEventListener('mousedown', (event) => event.preventDefault());

  input.addEventListener('keydown', (event) => {
    const count = rows().length;
    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowUp': {
        event.preventDefault();
        if (!isOpen()) open();
        const step = event.key === 'ArrowDown' ? 1 : -1;
        active = (active + step + count) % count;
        render();
        list.children[active]?.scrollIntoView({ block: 'nearest' });
        break;
      }
      case 'Enter':
        if (isOpen() && active >= 0) {
          event.preventDefault();
          choose(rows()[active]);
        }
        break;
      case 'Escape':
        if (isOpen()) {
          event.preventDefault();
          close();
        }
        break;
    }
  });

  return {
    setText(text: string) {
      input.value = text;
    },
    focus() {
      input.focus();
    },
    refresh() {
      if (isOpen()) render();
    },
  };
}
