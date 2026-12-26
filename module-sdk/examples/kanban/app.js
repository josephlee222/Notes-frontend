// The board page: draws `state`, animates what moved, and turns clicks, drags and keys into actions.
import { addColumn, archive, discard, fold, moveCards, moveColumn, openNote, roomForColumn, sendAgain } from './actions.js';
import { canWrite, toggleList } from './cards.js';
import { cardNodes, startAdding, strays, updateColumns } from './columns.js';
import { dayOf } from './board.js';
import { animate, h, icon, isEnter, reduced } from './dom.js';
import { dragging, sortable } from './drag.js';
import { speak, t, titleOf } from './i18n.js';
import { cardMenu, columnMenu, dateDialog, newColumn } from './menus.js';
import { measure, slide } from './motion.js';
import { connect, onTheme } from './notes-sdk.js';
import { canEdit, drawWith, isFolded, render, settled, start, state } from './state.js';
import { focusSearch, makeToolbar, updateToolbar } from './toolbar.js';
import { menuOpen, snack } from './ui.js';

const root = document.getElementById('board');
const say = document.getElementById('say'); // what a screen reader hears of moves made with the keys
const end = h('div', { class: 'tail' });

// ---- Drawing ---------------------------------------------------------------------------------------------------------

let first = true;
function draw({ landed, fresh = false } = {}) {
  if (dragging()) return; // what is dragged ends with a drawing of its own
  const still = reduced() || first || fresh;
  const before = !still && measure([...cardNodes.values(), ...root.querySelectorAll('.column')], root.querySelectorAll('.cards'), landed);
  const focus = document.activeElement?.closest?.('.card, .column');
  const focused = document.activeElement;

  // Where the focus goes when its card leaves the board: the next one, or the button below.
  const near = focus?.matches('.card') ? [neighbour(focus, 'ArrowDown'), neighbour(focus, 'ArrowUp'), focus.closest('.column')?.parts.add] : [];

  root.setAttribute('aria-busy', String(!state.loaded));
  const { shown, after } = updateColumns(root);
  updateToolbar();
  const add = roomForColumn() && h('button', { type: 'button', class: 'add-column', 'data-do': 'add-column' }, icon('add'), h('span', {}, t('Add a column')));
  const tail = state.loaded ? [...(roomForColumn() ? strays() : []), add].filter(Boolean) : [];
  const key = tail.map((e) => e.textContent).join('\n');
  if (end.dataset.key !== key) {
    end.dataset.key = key;
    end.replaceChildren(...tail);
  }
  if (after ? after.nextSibling !== end : root.firstChild !== end) root.append(end);

  // One card is in the tab order; the arrow keys go to the others.
  const current = shown.includes(focus) ? focus : shown.find((n) => n.tabIndex === 0) || shown[0];
  for (const n of shown) n.tabIndex = n === current ? 0 : -1;
  if (focused !== document.activeElement && focused?.isConnected && focus) focused.focus({ preventScroll: true });
  else if (focus && document.activeElement === document.body) {
    // A part of it was made again: the same button in there, or the card. Else it left.
    const what = focused.dataset.do;
    const same = focus.isConnected && focus.offsetParent && ((what && focus.querySelector(`[data-do="${what}"]`)) || (focus.matches('.card') && focus));
    const next = !same && near.find((n) => n?.isConnected && n.offsetParent);
    if (same) same.focus({ preventScroll: true });
    else if (next?.matches('.card')) focusCard(next);
    else next?.focus();
  }
  if (first && state.loaded) first = false;
  if (fresh) animate(root, [{ opacity: 0 }, { opacity: 1 }], { duration: 200 });
  if (still) return;
  slide(shown, before, { landed: landed && cardNodes.get(landed.id) });
  slide(root.querySelectorAll('.column'), before, { landed: landed && root.querySelector(`.column[data-column="${CSS.escape(landed.id)}"]`), flying: false });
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

const focusCard = (node) => {
  if (!node) return;
  root.querySelectorAll('.card[tabindex="0"]').forEach((n) => (n.tabIndex = -1));
  node.tabIndex = 0;
  node.focus();
  node.scrollIntoView({ block: 'nearest', inline: 'nearest' });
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
  const place = [...(cardNodes.get(card.id)?.parentNode.children || [])].indexOf(cardNodes.get(card.id)) + 1;
  say.textContent = t('{title}: {column}, place {n}', { title: titleOf(card), column: to.name, n: place });
  focusCard(cardNodes.get(card.id));
}

document.addEventListener('keydown', (e) => {
  if (e.defaultPrevented || menuOpen() || dragging() || !state.board || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.target.closest?.('input, textarea, dialog')) return;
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

connect().then(async ({ language, features }) => {
  await speak(language);
  document.title = t('Board');
  state.reminders = !features || features.includes('reminders');
  makeToolbar();
  drawWith((options) => state.board && draw(options));
  onTheme(() => state.board && draw());
  // Tomorrow becomes Today at midnight.
  let day = dayOf(new Date());
  setInterval(() => day !== dayOf(new Date()) && ((day = dayOf(new Date())), render()), 60_000);
  start();
});
