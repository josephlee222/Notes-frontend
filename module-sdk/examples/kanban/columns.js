// The columns of a board: heads, the cards in them, and the box a new card is typed in.
import { button, el, grow, icon, onKeys, place, t, titleOf, tn } from 'notes-kit';
import ADD from 'notes-kit/icons/Add';
import LABEL from 'notes-kit/icons/LabelOutlined';
import MORE from 'notes-kit/icons/MoreVert';
import { addCard, addNote, fold, findNotes, roomForColumn } from './actions.js';
import { strayColumns } from './board.js';
import { makeCard, updateCard } from './cards.js';
import { isFiltering, isFolded, isShown, render, state } from './state.js';

/** A card's node by the note's id. Kept between draws. */
export const cardNodes = new Map();
const columnNodes = new Map();

function makeColumn(id) {
  const parts = {
    dot: el('span', { class: 'dot' }),
    name: el('h2'),
    count: el('span', { class: 'count' }),
    more: button(t('More'), { icon: MORE, round: true, class: 'more', 'aria-haspopup': 'menu', 'data-do': 'column' }),
    empty: el('p', { class: 'empty', hidden: true }),
    list: el('ul', { class: 'cards' }),
    add: button(t('Add a card'), { icon: ADD, class: 'add', 'data-do': 'add' }),
  };
  const node = el('section', { class: 'column', 'data-column': id }, el('header', null, parts.dot, parts.name, parts.count, parts.more), parts.empty, parts.list, el('div', { class: 'foot' }, parts.add));
  node.parts = parts;
  return node;
}

/** Bring the columns up to date, with `end` after the last one. Gives the nodes of the cards that show. */
export function updateColumns(root, end) {
  const { board, cards, lists, loaded } = state;
  const shown = [];
  for (const column of board.columns) {
    if (!columnNodes.has(column.id)) columnNodes.set(column.id, makeColumn(column.id));
    const node = columnNodes.get(column.id);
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
    const drawn = (folded ? [] : visible).map((id) => {
      const card = cards.get(id);
      const c = cardNodes.get(id) || cardNodes.get(card.was) || makeCard(id);
      cardNodes.delete(card.was);
      cardNodes.set(id, c);
      updateCard(c, card, column);
      return c;
    });
    shown.push(...drawn);
    if (loaded || visible.length) place(list, drawn);
    else if (!list.children.length) list.append(...Array.from({ length: 1 + (board.columns.indexOf(column) % 3) }, () => el('li', { class: 'skeleton' })));
    empty.hidden = !loaded || !!visible.length || folded;
    if (!empty.hidden) empty.textContent = isFiltering() ? (ids.length ? t('No card matches') : t('No cards')) : cards.size || column !== board.columns[0] ? t('No cards') : t('Add the first card below. Each card is a note, so it is in Notes, too.');
    adding(node, column, add);
  }
  for (const id of columnNodes.keys()) if (!board.columns.some((c) => c.id === id)) columnNodes.delete(id);
  place(root, [...board.columns.map((c) => columnNodes.get(c.id)), end]);
  const now = new Set(shown);
  for (const [id, n] of cardNodes) {
    if (now.has(n)) continue;
    cardNodes.delete(id);
    n.remove();
  }
  return shown;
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

function adding(node, column, add) {
  const box = node.querySelector('.new');
  const on = state.adding?.column === column.id;
  add.hidden = on;
  if (on === !!box) return;
  if (on) add.before(newCard(column));
  else box.remove();
}

function newCard({ id }) {
  // (The column may be renamed meanwhile.)
  const column = () => state.board.columns.find((c) => c.id === id);
  const area = grow(el('textarea', { rows: 2, placeholder: t('What needs doing?'), 'aria-label': t('New card in {column}', { column: column().name }), maxLength: 2000, enterkeyhint: 'done' }));
  const found = el('ul', { class: 'found', hidden: true, 'aria-label': t('Notes you have') });
  const root = el('div', { class: 'new' }, area, found, el('p', { class: 'hint' }, t('Enter to add, Shift+Enter for a new line')));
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
      found.replaceChildren(...list.map((n) => el('li', null, el('button', { type: 'button', onclick: () => (clear(), addNote(column(), n)) }, icon(ADD), el('span', null, titleOf(n))))));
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

/** What is there to make columns with: labels under the board that aren't one yet, and a button for a new one. */
export function tail() {
  if (!state.loaded || !roomForColumn()) return [];
  const strays = strayColumns(state.board, [...state.cards.values()]).map((s) =>
    el('button', { type: 'button', class: 'stray', 'data-do': 'stray', 'data-name': s.name, title: t('Notes have this label, but it isn’t a column yet') }, icon(LABEL), el('span', null, s.name), el('small', null, tn(s.count, '{n} note', '{n} notes'))),
  );
  return [...strays, button(t('Add a column'), { icon: ADD, class: 'add-column', 'data-do': 'add-column' })];
}
