// Which board, search and filters: in the app's own bar, or in one above the board where an older app has none for modules.
// Under it are the filters that are on.
import { matches, otherLabels } from './board.js';
import { h, icon, ICONS, isEscape } from './dom.js';
import { compareText, t, tn } from './i18n.js';
import { boardItems } from './menus.js';
import { bar, notes } from './notes-sdk.js';
import { isFiltering, isShown, render, state } from './state.js';
import { openMenu } from './ui.js';

const row = document.getElementById('bar');
const chips = document.getElementById('chips');
let parts = null;

export function makeToolbar() {
  if (bar.here) return;
  const name = h('span', { class: 'label' });
  const boards = h('button', { type: 'button', class: 'boards', 'aria-haspopup': 'menu', onclick: () => openMenu(boards, boardItems(), { label: t('Boards') }) }, icon('board'), name, icon('down'));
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
  const filter = h('button', { type: 'button', class: 'round', 'aria-haspopup': 'menu', 'aria-label': t('Filter'), title: t('Filter'), onclick: () => openMenu(filter, filterItems, { label: t('Filter') }) }, icon('filter'), badge);
  parts = { name, boards, input, clear, badge, filter };
  row.replaceChildren(boards, search, filter);
  row.hidden = false;
}

const outlined = (items) => items.map((i) => (i?.icon ? { ...i, icon: ICONS[i.icon] } : i));

export function updateToolbar() {
  const { filter, hidden, cards, lists, loaded } = state;
  const { name } = state.board;
  const n = filter.labels.size + (filter.date ? 1 : 0);
  if (bar.here) {
    bar.set({
      title: name,
      menu: outlined(boardItems()),
      menuLabel: t('Boards'),
      search: { value: filter.text, placeholder: t('Search this board'), onInput: setText },
      actions: [{ id: 'filter', icon: ICONS.filter, label: t('Filter'), badge: n, on: !!n, menu: outlined(filterItems()) }],
    });
  } else {
    parts.name.textContent = name;
    parts.boards.setAttribute('aria-label', t('Board: {name}. Change or manage boards', { name }));
    if (parts.input.value !== filter.text) parts.input.value = filter.text;
    parts.clear.hidden = !filter.text;
    parts.badge.hidden = !n;
    parts.badge.textContent = n || '';
    parts.filter.classList.toggle('on', !!n);
    row.classList.toggle('many', state.boards.length > 1);
  }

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

export const focusSearch = () => (bar.here ? bar.search() : parts.input.focus());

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

const MANY = 250; // labels in the menu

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

function filterItems() {
  const on = Object.values(state.lists).flat().map((id) => state.cards.get(id));
  const count = (date) => on.filter((c) => c && matches(c, state.board, { date })).length;
  const all = labelsOnBoard();
  // (A menu in the app bar shows 300 items. Those that are on are there then, and the ones most cards have.)
  const { labels: picked } = state.filter;
  const first = new Set([...all].sort((a, b) => picked.has(b.key) - picked.has(a.key) || b.count - a.count).slice(0, MANY));
  const labels = all.filter((l) => first.has(l)); // (in the order they were in: the one that was pressed stays where it is)
  return [
    { heading: t('Date') },
    ...Object.entries(dates()).map(([k, label]) => ({ label, checked: state.filter.date === k, hint: String(count(k)), stay: true, onPick: () => setDate(k) })),
    labels.length > 0 && { heading: t('Labels') },
    ...labels.map((l) => ({ label: l.name, checked: state.filter.labels.has(l.key), hint: String(l.count), stay: true, onPick: () => toggleLabel(l.key) })),
    isFiltering() && { divider: true },
    isFiltering() && { label: t('Clear all'), icon: 'close', onPick: () => (Object.assign(state.filter, { date: '', labels: new Set() }), setText('')) },
  ];
}
