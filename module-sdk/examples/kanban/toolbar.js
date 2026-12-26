// The bar above the board: which board, search and filters.
import { matches, otherLabels } from './board.js';
import { h, icon, isEscape } from './dom.js';
import { compareText, t, tn } from './i18n.js';
import { boardMenu } from './menus.js';
import { notes } from './notes-sdk.js';
import { isFiltering, isShown, render, state } from './state.js';
import { openMenu } from './ui.js';

const bar = document.getElementById('bar');
const chips = document.getElementById('chips');
let parts = null;

export function makeToolbar() {
  const name = h('span', { class: 'label' });
  const boards = h('button', { type: 'button', class: 'boards', 'aria-haspopup': 'menu', onclick: () => boardMenu(boards) }, icon('board'), name, icon('down'));
  const input = h('input', { type: 'search', placeholder: t('Search this board'), 'aria-label': t('Search this board'), autocomplete: 'off', enterkeyhint: 'search' });
  const clear = h('button', { type: 'button', class: 'clear', hidden: true, 'aria-label': t('Clear'), title: t('Clear'), onclick: () => (setText(''), input.focus()) }, icon('close'));
  const search = h('label', { class: 'search' }, icon('search'), input, clear);
  input.addEventListener('input', () => setText(input.value));
  input.addEventListener('keydown', (e) => {
    if (!isEscape(e)) return;
    if (input.value) setText('');
    else input.blur();
    e.preventDefault();
    e.stopPropagation();
  });
  const badge = h('span', { class: 'badge', hidden: true });
  const filter = h('button', { type: 'button', class: 'round', 'aria-haspopup': 'menu', 'aria-label': t('Filter'), title: t('Filter'), onclick: () => filterMenu(filter) }, icon('filter'), badge);
  parts = { name, boards, input, clear, badge, filter };
  bar.replaceChildren(boards, search, filter);
  bar.hidden = false;
}

export function updateToolbar() {
  const { board, boards, filter, hidden, cards, lists, loaded } = state;
  parts.name.textContent = board.name;
  parts.boards.setAttribute('aria-label', t('Board: {name}. Change or manage boards', { name: board.name }));
  if (parts.input.value !== filter.text) parts.input.value = filter.text;
  parts.clear.hidden = !filter.text;
  const n = filter.labels.size + (filter.date ? 1 : 0);
  parts.badge.hidden = !n;
  parts.badge.textContent = n || '';
  parts.filter.classList.toggle('on', !!n);
  bar.classList.toggle('many', boards.length > 1);

  const ids = Object.values(lists).flat();
  const on = [];
  if (isFiltering() && loaded) on.push(h('span', { role: 'status' }, tn(ids.length, '{shown} of {n} card', '{shown} of {n} cards', { shown: ids.filter((id) => cards.has(id) && isShown(id)).length })));
  const chip = (label, onclick) => h('button', { type: 'button', class: 'chip', 'aria-label': t('Remove the filter “{name}”', { name: label }), onclick }, label, icon('close'));
  if (filter.date) on.push(chip(dates()[filter.date], () => setDate(filter.date)));
  on.push(...labelsOnBoard().filter((l) => filter.labels.has(l.key)).map((l) => chip(l.name, () => toggleLabel(l.key))));
  if (hidden) on.push(h('span', {}, tn(hidden, '{n} more card isn’t shown. Archive finished ones to see it.', '{n} more cards aren’t shown. Archive finished ones to see them.')));
  const key = on.map((e) => e.textContent).join('\n');
  if (chips.dataset.key !== key) {
    chips.dataset.key = key;
    chips.replaceChildren(...on);
  }
  chips.hidden = !on.length;
}

export const focusSearch = () => parts.input.focus();

// ---- Search ----------------------------------------------------------------------------------------------------------

let timer = 0;
function setText(text) {
  state.filter.text = text;
  state.filter.hits = null;
  render();
  // The title and the start of each note are known here; the server looks through all of it.
  clearTimeout(timer);
  const query = text.trim();
  if (query.length < 2) return;
  timer = setTimeout(async () => {
    const { board } = state;
    const found = await notes.list({ query, label: board.name, nested: true, limit: 200 }).catch(() => null);
    if (!found || state.filter.text !== text || state.board.id !== board.id) return;
    state.filter.hits = new Set(found.notes.map((n) => n.id));
    render();
  }, 250);
}

// ---- Filters ---------------------------------------------------------------------------------------------------------

const dates = () => ({ late: t('Overdue'), week: t('Due within 7 days'), none: t('No date') });
function setDate(date) {
  state.filter.date = state.filter.date === date ? '' : date;
  render();
}
function toggleLabel(key) {
  const { labels } = state.filter;
  if (!labels.delete(key)) labels.add(key);
  render();
}
/** The labels cards have besides the board's own: [{ key, name, count }] */
function labelsOnBoard() {
  const found = new Map();
  for (const c of state.cards.values()) {
    for (const name of otherLabels(state.board, c.tags)) {
      const key = name.toLowerCase();
      found.set(key, { key, name, count: (found.get(key)?.count || 0) + 1 });
    }
  }
  return [...found.values()].sort((a, b) => compareText(a.name, b.name));
}

function filterMenu(anchor) {
  const on = Object.values(state.lists).flat().map((id) => state.cards.get(id));
  const count = (date) => on.filter((c) => c && matches(c, state.board, { date })).length;
  openMenu(
    anchor,
    () => {
      const labels = labelsOnBoard();
      return [
        { heading: t('Date') },
        ...Object.entries(dates()).map(([k, label]) => ({ label, checked: state.filter.date === k, hint: count(k), stay: true, onPick: () => setDate(k) })),
        labels.length > 0 && { heading: t('Labels') },
        ...labels.map((l) => ({ label: l.name, checked: state.filter.labels.has(l.key), hint: l.count, stay: true, onPick: () => toggleLabel(l.key) })),
        isFiltering() && { divider: true },
        isFiltering() && { label: t('Clear all'), icon: 'close', onPick: () => (Object.assign(state.filter, { date: '', labels: new Set() }), setText('')) },
      ];
    },
    { label: t('Filter') },
  );
}
