// The columns of a board: heads, the cards in them, and the box a new card is typed in.
import { addCard, addNote, fold, findNotes } from './actions.js';
import { strayColumns } from './board.js';
import { makeCard, updateCard } from './cards.js';
import { grow, h, icon } from './dom.js';
import { t, tn } from './i18n.js';
import { isFiltering, isFolded, isShown, render, state } from './state.js';
import { onKeys } from './ui.js';

/** A card's node by the note's id. Kept between draws. */
export const cardNodes = new Map();
const columnNodes = new Map();

export function makeColumn(id) {
  const parts = {
    dot: h('span', { class: 'dot' }),
    name: h('h2', {}),
    count: h('span', { class: 'count' }),
    list: h('ul', { class: 'cards' }),
    empty: h('p', { class: 'empty', hidden: true }),
    add: h('button', { type: 'button', class: 'add', 'data-do': 'add' }, icon('add'), t('Add a card')),
  };
  const more = h('button', { type: 'button', class: 'more', 'aria-haspopup': 'menu', 'data-do': 'column', title: t('More') }, icon('more'));
  const node = h(
    'section',
    { class: 'column', 'data-column': id },
    h('header', {}, parts.dot, parts.name, parts.count, more),
    parts.list,
    h('div', { class: 'foot' }, parts.add),
  );
  parts.list.before(parts.empty);
  node.parts = { ...parts, more };
  return node;
}

/** Bring the columns up to date. Gives the nodes of the cards that show, and the last column's. */
export function updateColumns(root) {
  const { board, cards, lists, loaded } = state;
  const used = new Set();
  const shown = [];
  let after = null;
  // (Moving a node takes its focus away, so only what is out of place moves.)
  const put = (parent, node, prev) => {
    const next = prev ? prev.nextSibling : parent.firstChild;
    if (next !== node) parent.insertBefore(node, next);
  };
  for (const column of board.columns) {
    let node = columnNodes.get(column.id);
    if (!node) columnNodes.set(column.id, (node = makeColumn(column.id)));
    used.add(column.id);
    put(root, node, after);
    after = node;
    const { dot, name, count, list, empty, add, more } = node.parts;
    const ids = lists[column.id] || [];
    const visible = ids.filter((id) => cards.has(id) && isShown(id));
    const folded = isFolded(column);
    const over = !!column.limit && ids.length > column.limit;
    dot.dataset.color = column.color || 'none';
    name.textContent = column.name;
    count.textContent = !loaded ? '' : isFiltering() && visible.length !== ids.length ? `${visible.length} / ${ids.length}` : column.limit ? `${ids.length} / ${column.limit}` : ids.length;
    count.hidden = !loaded;
    count.title = over ? t('More than the limit of {n}', { n: column.limit }) : '';
    node.classList.toggle('over', over);
    node.classList.toggle('folded', folded);
    node.classList.toggle('finished', !!column.done);
    node.setAttribute('aria-label', column.name);
    more.setAttribute('aria-label', t('More for {column}', { column: column.name }));
    list.setAttribute('aria-label', column.name);
    unfold(node, column, folded);

    // (A folded one draws none of its cards: a long list of finished ones costs nothing.)
    const drawn = folded ? [] : visible;
    if (!loaded && !visible.length) {
      if (!list.children.length) list.append(...Array.from({ length: 1 + (board.columns.indexOf(column) % 3) }, () => h('li', { class: 'skeleton' })));
    } else list.querySelectorAll('.skeleton').forEach((n) => n.remove());
    let prev = null;
    for (const id of drawn) {
      const card = cards.get(id);
      let c = cardNodes.get(id) || (card.was && cardNodes.get(card.was));
      if (!c) c = makeCard(id);
      if (card.was) cardNodes.delete(card.was);
      cardNodes.set(id, c);
      updateCard(c, card, column);
      put(list, c, prev);
      prev = c;
      shown.push(c);
    }
    empty.hidden = !loaded || !!visible.length || folded;
    if (!empty.hidden) empty.textContent = isFiltering() ? (ids.length ? t('No card matches') : t('No cards')) : cards.size || column !== board.columns[0] ? t('No cards') : t('Add the first card below. Each card is a note, so it is in Notes, too.');
    adding(node, column, add);
  }
  for (const [id, node] of columnNodes) {
    if (used.has(id)) continue;
    node.remove();
    columnNodes.delete(id);
  }
  const now = new Set(shown);
  for (const [id, n] of cardNodes) {
    if (now.has(n)) continue;
    cardNodes.delete(id);
    n.remove();
  }
  return { shown, after };
}

/** A folded column opens with a click or Enter anywhere on it. */
function unfold(node, column, folded) {
  const head = node.firstChild;
  if (!folded) {
    head.removeAttribute('role');
    head.removeAttribute('tabindex');
    Object.assign(head, { onclick: null, onkeydown: null });
    return;
  }
  head.setAttribute('role', 'button');
  head.tabIndex = 0;
  if (document.activeElement === node.parts.more) head.focus(); // (it is hidden now)
  head.onclick = () => fold(column, false);
  head.onkeydown = (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    e.stopPropagation();
    fold(column, false);
    node.parts.more.focus();
  };
}

// ---- A new card ------------------------------------------------------------------------------------------------------

export function startAdding(column) {
  state.adding = { column: column.id };
  if (isFolded(column)) fold(column, false);
  else render();
  columnNodes.get(column.id)?.querySelector('.new textarea')?.focus();
}

function adding(node, column, button) {
  const box = node.querySelector('.new');
  const on = state.adding?.column === column.id;
  button.hidden = on;
  if (on === !!box) return;
  if (on) button.before(newCard(column));
  else box.remove();
}

function newCard({ id }) {
  // (The column may be renamed meanwhile.)
  const column = () => state.board.columns.find((c) => c.id === id);
  const area = grow(h('textarea', { rows: 2, placeholder: t('What needs doing?'), 'aria-label': t('New card in {column}', { column: column().name }), maxLength: 2000, enterkeyhint: 'done' }));
  const found = h('ul', { class: 'found', hidden: true, 'aria-label': t('Notes you have') });
  const root = h('div', { class: 'new' }, area, found, h('p', { class: 'hint' }, t('Enter to add, Shift+Enter for a new line')));
  const end = (focus) => {
    if (state.adding?.column !== id) return;
    state.adding = null;
    render();
    if (focus) columnNodes.get(id)?.parts.add.focus();
  };
  const clear = () => {
    area.value = '';
    area.dispatchEvent(new Event('input'));
    area.focus();
  };
  const add = () => {
    const text = area.value.trim();
    if (!text) return end(true);
    clear();
    addCard(column(), text);
    root.scrollIntoView({ block: 'nearest' });
  };
  onKeys(area, { enter: add, escape: () => end(true) });
  // A press beside the field leaves the focus in it: Safari on a Mac doesn't give it to a button, so the box would close
  // before the click.
  root.addEventListener('mousedown', (e) => e.target !== area && e.preventDefault());

  // Notes with this title already? They can be cards, too.
  let timer = 0;
  let asked = '';
  area.addEventListener('input', () => {
    clearTimeout(timer);
    const query = area.value.trim();
    asked = query;
    if (query.length < 2 || query.includes('\n')) {
      found.hidden = true;
      return;
    }
    timer = setTimeout(async () => {
      const list = await findNotes(query).catch(() => []);
      if (asked !== query || !root.isConnected) return;
      found.replaceChildren(
        ...list.map((n) =>
          h('li', {}, h('button', { type: 'button', onclick: () => (clear(), addNote(column(), n)) }, icon('add'), h('span', {}, n.title?.trim() || t('Untitled')))),
        ),
      );
      found.hidden = !list.length;
    }, 250);
  });
  // Tapping elsewhere closes the box, and keeps what is typed as a card. (Not while the app itself is left.)
  root.addEventListener('focusout', (e) => {
    if (root.contains(e.relatedTarget) || !document.hasFocus()) return;
    setTimeout(() => {
      if (root.contains(document.activeElement) || state.adding?.column !== id) return;
      const text = area.value.trim();
      end(false);
      if (text) addCard(column(), text);
    });
  });
  return root;
}

// ---- After the last column -------------------------------------------------------------------------------------------

/** Labels under the board that aren't columns yet, to make into one. */
export function strays() {
  if (!state.loaded) return [];
  return strayColumns(state.board, [...state.cards.values()]).map((s) =>
    h('button', { type: 'button', class: 'stray', 'data-do': 'stray', 'data-name': s.name, title: t('Notes have this label, but it isn’t a column yet') }, icon('label'), h('span', {}, s.name), h('small', {}, tn(s.count, '{n} note', '{n} notes'))),
  );
}
