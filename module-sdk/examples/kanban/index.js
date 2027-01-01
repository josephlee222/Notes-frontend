// The board page: draws `state`, animates what moved, and turns clicks, drags and keys into actions.
import { animate, el, isEnter, isTyping, keepFocus, menuOpen, onNewDay, reduced, refill, say, snack, start, t, titleOf } from 'notes-kit';
import { addColumn, archive, discard, fold, moveCards, moveColumn, openNote, sendAgain } from './actions.js';
import { canWrite, toggleList } from './cards.js';
import { cardNodes, startAdding, tail, updateColumns } from './columns.js';
import { dragging, sortable } from './drag.js';
import { cardMenu, columnMenu, dateDialog, newColumn } from './menus.js';
import { measure, slide } from './motion.js';
import { canEdit, drawWith, follow, isFolded, render, settled, state } from './state.js';
import { texts } from './texts.js';
import { focusSearch, makeToolbar, updateToolbar } from './toolbar.js';
import './colours.css';
import './drag.css';
import './style.css';

const root = el('main', { class: 'board', 'aria-busy': 'true' });
const end = el('div', { class: 'tail' });

// ---- Drawing ---------------------------------------------------------------------------------------------------------

let first = true;
function draw({ landed, fresh = false } = {}) {
  if (!state.board || dragging()) return; // what is dragged ends with a drawing of its own
  const still = reduced() || first || fresh;
  const columns = () => root.querySelectorAll('.column');
  const before = !still && measure([...cardNodes.values(), ...columns()], root.querySelectorAll('.cards'), landed);
  let shown;
  // Where the focus goes when its card leaves the board: the next one, or the button below.
  const card = document.activeElement?.closest?.('.card');
  const near = card ? [card, neighbour(card, 'ArrowDown'), neighbour(card, 'ArrowUp'), card.closest('.column')?.parts.add] : [];
  keepFocus(
    root,
    () => {
      root.setAttribute('aria-busy', String(!state.loaded));
      shown = updateColumns(root, end);
      const more = tail();
      refill(end, more.map((n) => n.textContent).join('\n'), () => more);
    },
    () => near.find((n) => n?.isConnected && n.offsetParent),
  );
  updateToolbar();
  // One card is in the tab order; the arrow keys go to the others.
  const focus = shown.find((n) => n.contains(document.activeElement));
  const current = focus || shown.find((n) => n.tabIndex === 0) || shown[0];
  for (const n of shown) n.tabIndex = n === current ? 0 : -1;
  if (card && focus && focus !== card) focus.scrollIntoView(NEAREST);

  if (first && state.loaded) first = false;
  if (fresh) animate(root, [{ opacity: 0 }, { opacity: 1 }], { duration: 200 });
  if (still) return;
  slide(shown, before, { landed: landed && cardNodes.get(landed.id) });
  slide(columns(), before, { landed: landed && [...columns()].find((n) => n.dataset.column === landed.id), flying: false });
}

// ---- Clicks ----------------------------------------------------------------------------------------------------------

const cardOf = (node) => state.cards.get(node?.closest?.('.card')?.dataset.id);
const columnOf = (node) => state.board?.columns.find((c) => c.id === node?.closest?.('.column')?.dataset.column);

root.addEventListener('click', (e) => {
  const button = e.target.closest('button');
  if (!button) return;
  const card = cardOf(button);
  if (card) {
    if (button.classList.contains('more')) cardMenu(card.id, button);
    else if (button.dataset.do === 'checklist') toggleList(card.id);
    else if (button.dataset.do === 'date') dateDialog(card.id);
    else if (button.dataset.do === 'retry') sendAgain();
    else if (button.dataset.do === 'discard') discard(card.id);
    return;
  }
  const what = button.dataset.do;
  if (what === 'add') startAdding(columnOf(button));
  else if (what === 'column') columnMenu(columnOf(button).id, button);
  else if (what === 'add-column') newColumn();
  else if (what === 'stray') addColumn(button.dataset.name);
});
root.addEventListener('contextmenu', (e) => {
  if (e.target.closest('input, textarea')) return;
  const card = cardOf(e.target);
  const column = columnOf(e.target);
  if (!card && !(column && e.target.closest('header'))) return;
  e.preventDefault();
  // (The menu key gives no place: beside the card's button then.)
  const point = e.clientX || e.clientY ? { x: e.clientX, y: e.clientY } : null;
  const node = e.target.closest(card ? '.card' : '.column');
  if (card) cardMenu(card.id, point ? node : node.querySelector('.more'), point);
  else columnMenu(column.id, node.querySelector('.more'), point);
});

// ---- Dragging --------------------------------------------------------------------------------------------------------

sortable({
  root,
  item: '.card',
  list: '.cards',
  zone: '.column',
  scroller: root,
  canDrag: (node) => {
    const card = cardOf(node);
    if (card?.temp || state.renaming === card?.id) return false;
    if (!canEdit(card)) snack(t('Locked notes stay where they are.'));
    return canEdit(card);
  },
  onTap: (node) => {
    const card = cardOf(node);
    if (card && !card.temp && state.renaming !== card.id) openNote(card.id);
  },
  onHold: (node, point) => cardMenu(node.dataset.id, node, point),
  onDrop: (node, { list, at, ...where }) => {
    const { id } = node.dataset;
    const column = list && columnOf(list);
    const landed = { id, ...where };
    if (!column || !state.cards.has(id)) render({ landed });
    else moveCards([id], column, isFolded(column) ? null : at, { landed });
    settled();
  },
});
sortable({
  root,
  item: '.column',
  ignore: '.cards, .foot, .empty, button, input, textarea',
  list: '.board',
  axis: 'x',
  gap: 12,
  scroller: root,
  onTap: (node) => {
    const column = columnOf(node);
    if (column && isFolded(column)) fold(column, false);
  },
  onHold: (node, point) => columnMenu(node.dataset.column, node.querySelector('.more'), point),
  onDrop: (node, { list, at, ...where }) => {
    const column = columnOf(node);
    const landed = { id: column?.id, ...where };
    if (!column || !list || at === state.board.columns.indexOf(column)) render({ landed });
    else moveColumn(column, at, { landed });
    settled();
  },
});

// ---- Keys ------------------------------------------------------------------------------------------------------------

const NEAREST = { block: 'nearest', inline: 'nearest' };
const focusCard = (node) => {
  if (!node) return;
  root.querySelectorAll('.card[tabindex="0"]').forEach((n) => (n.tabIndex = -1));
  node.tabIndex = 0;
  node.focus();
  node.scrollIntoView(NEAREST);
};

/** The card an arrow key goes to: along the column, or at the same height in the nearest one that has cards. */
function neighbour(node, key) {
  const list = node.parentNode;
  const all = [...list.children];
  const i = all.indexOf(node);
  if (key === 'ArrowDown') return all[i + 1];
  if (key === 'ArrowUp') return all[i - 1];
  const lists = [...root.querySelectorAll('.cards')];
  const step = key === 'ArrowRight' ? 1 : -1;
  const y = node.getBoundingClientRect().top;
  for (let k = lists.indexOf(list) + step; lists[k]; k += step) {
    const cards = [...lists[k].querySelectorAll('.card')];
    if (cards.length) return cards.reduce((a, b) => (Math.abs(b.getBoundingClientRect().top - y) < Math.abs(a.getBoundingClientRect().top - y) ? b : a));
  }
  return null;
}

/** Move a card with the keys: one place up or down, or to the column beside it. */
function moveByKey(card, node, key) {
  const { columns } = state.board;
  const column = columnOf(node);
  const cards = [...node.parentNode.children];
  const i = cards.indexOf(node);
  let to = column;
  let at = i;
  if (key === 'ArrowUp' || key === 'ArrowDown') at += key === 'ArrowUp' ? -1 : 1;
  else to = columns[columns.indexOf(column) + (key === 'ArrowLeft' ? -1 : 1)];
  if (!to || at < 0 || (to === column && at >= cards.length)) return;
  if (isFolded(to)) fold(to, false);
  moveCards([card.id], to, at);
  const now = cardNodes.get(card.id);
  say(t('{title}: {column}, place {n}', { title: titleOf(card), column: to.name, n: [...(now?.parentNode.children || [])].indexOf(now) + 1 }));
  focusCard(now);
}

document.addEventListener('keydown', (e) => {
  if (e.defaultPrevented || menuOpen() || isTyping(e) || dragging() || !state.board || e.ctrlKey || e.metaKey || e.altKey) return;
  const node = e.target.closest?.('.card') === e.target ? e.target : null;
  const card = node && cardOf(node);
  const arrow = e.key.startsWith('Arrow');
  if (card && arrow) {
    if (!e.shiftKey) focusCard(neighbour(node, e.key));
    else if (canEdit(card)) moveByKey(card, node, e.key);
  } else if (card && (isEnter(e) || e.key === ' ')) {
    if (!card.temp) openNote(card.id);
  } else if (card && e.key === 'F2' && canWrite(card)) {
    state.renaming = card.id;
    render();
  } else if (card && e.key === 'Delete' && (canEdit(card) || card.failed)) {
    if (card.failed) discard(card.id);
    else archive([card.id]);
  } else if (card && e.key === 'm') cardMenu(card.id, node.querySelector('.more')); // (a Mac has no key for menus)
  else if (e.key === 'n' && state.board.columns.length) startAdding(columnOf(e.target) || state.board.columns.find((c) => !isFolded(c)) || state.board.columns[0]);
  else if (e.key === '/') focusSearch();
  else return;
  e.preventDefault();
});

// ---- Start -----------------------------------------------------------------------------------------------------------

start({
  title: 'Board',
  texts,
  run({ features }) {
    state.reminders = !features || features.includes('reminders');
    document.body.append(...makeToolbar(), root);
    drawWith(draw);
    onNewDay(() => render()); // (Tomorrow becomes Today.)
    follow();
  },
});
