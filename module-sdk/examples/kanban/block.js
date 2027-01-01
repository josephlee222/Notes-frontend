// A ```kanban code block drawn as a small board (lanes.js reads its text). Where the note can be edited, cards can be
// dragged, ticked, typed in and added, and each change goes back into the block's text. Someone else may change that text
// at any moment, so every change here says which card and column it is about, not where they are (changes.js).
import { button, changesTo, dayText, el, grow, historyOf, isEnter, isEscape, isTyping, keepFocus, place, reduced, start, t, undoKey } from 'notes-kit';
import ADD from 'notes-kit/icons/Add';
import { block, context, onContext, ui } from 'notes-sdk';
import { isLate } from './board.js';
import { plain } from './checklist.js';
import { dragging, sortable } from './drag.js';
import { addCard, cardNow, laneNow, moveCard, namesIn, parse, setDone, setText, setTextOf } from './lanes.js';
import { measure, slide } from './motion.js';
import { texts } from './texts.js';
import './colours.css';
import './block.css';
import './drag.css';

const root = el('main', { class: 'lanes' });
document.body.append(root);
let lanes = []; // the nodes of the columns; field: where a new card is typed
let cards = new Map(); // what a card says -> its node, so the ones that stay are known in the next text
let typing = null; // the card whose text is being typed: { node }
let drawn = ''; // the text on screen: a card's `line` counts in it
let first = true;

const editable = () => !!context().editable;

function draw({ landed } = {}) {
  if (dragging() || typing) return;
  const code = changes.text();
  const still = first || reduced();
  const before = !still && measure(cards.values(), root.querySelectorAll('ul'), landed);
  const parsed = parse(code);
  if (!parsed.length) parsed.push({ name: null, cards: [] }); // (emptied: still a place for what is being typed)
  keepFocus(root, () => update(code, parsed));
  first = false;
  if (!still) slide(cards.values(), before, { landed: landed?.node });
}
function update(code, parsed) {
  placeLanes(code, parsed);
  drawn = code;
  const next = new Map();
  parsed.forEach((lane, i) => {
    const { node: section, name, count, list, empty, add, field } = lanes[i];
    section.dataset.lane = i;
    name.textContent = lane.name ?? t('Cards');
    count.textContent = lane.cards.length;
    empty.hidden = !!lane.cards.length;
    empty.textContent = t('No cards');
    add.hidden = !editable() || !!field;
    field?.setAttribute('aria-label', t('New card in {column}', { column: name.textContent }));
    add.lastChild.textContent = t('Add a card');
    place(
      list,
      lane.cards.map((card) => {
        let key = card.body;
        while (next.has(key)) key += '\n'; // the same words twice
        const node = cards.get(key) || makeCard();
        next.set(key, node);
        updateCard(node, card);
        return node;
      }),
    );
  });
  cards = next;
}

/** As many columns as the text has. One with a field in it goes along with its column, wherever that is by now. */
function placeLanes(code, parsed) {
  const next = parsed.map(() => null);
  const free = lanes.filter((lane) => !lane.field);
  const names = namesIn(drawn);
  lanes.forEach((lane, i) => {
    if (!lane.field) return;
    let at = laneNow(code, names, i);
    if (at < 0) {
      if (lane.field.value.trim()) say(gone(lane.name.textContent));
      at = Math.min(i, parsed.length - 1);
    }
    if (next[at]) {
      typeIn(next[at], lane.field.value);
      lane.field = null;
    } else next[at] = lane;
  });
  for (let i = 0; i < parsed.length; i++) next[i] ||= free.shift() || makeLane();
  lanes = next;
  place(root, lanes.map((lane) => lane.node));
}

function makeLane() {
  const lane = {
    name: el('span', { class: 'name' }),
    count: el('span', { class: 'count' }),
    list: el('ul'),
    empty: el('p'),
    add: button('', { icon: ADD, class: 'add', onclick: () => typeIn(lane).focus() }),
    field: null,
  };
  lane.node = el('section', { class: 'lane' }, el('h2', null, lane.name, lane.count), lane.empty, lane.list, lane.add);
  return lane;
}

function makeCard() {
  const tick = () => {
    const { checked } = check;
    change(onCard(node.card, (code, line) => setDone(code, line, checked)));
  };
  const check = el('input', { type: 'checkbox', onchange: tick });
  const text = el('span', { class: 'text' });
  const due = el('time');
  const node = el('li', { class: 'card' }, check, text, due);
  node.parts = { check, text, due };
  return node;
}
function updateCard(node, card) {
  const { check, text, due } = node.parts;
  node.card = card;
  node.classList.toggle('done', !!card.done);
  check.hidden = card.done == null;
  check.checked = !!card.done;
  check.disabled = !editable();
  const words = plain(card.text.slice(0, 1000)) || card.text;
  check.setAttribute('aria-label', words);
  text.textContent = words;
  due.hidden = !card.due;
  due.textContent = card.due ? dayText(card.due) : '';
  due.className = card.due && !card.done && isLate({ due: card.due }) ? 'late' : '';
  if (editable()) node.tabIndex = 0;
  else node.removeAttribute('tabindex');
}

// ---- Changes ---------------------------------------------------------------------------------------------------------

const say = (text) => ui.toast(text).catch(() => {});
const gone = (column) => t('The column “{column}” is gone. What you typed is still here.', { column });

// What there is to a change besides its edit. typed: words of the person's own in it, for the column with this name;
// back(): put them in their field again; way: it takes another one back, or brings it back (historyOf).
const changes = changesTo({
  read: () => context().code ?? '',
  write: (code) => block.update(code),
  saved(change, code, next) {
    history.saved(change, code, next);
    keep();
  },
  lost(change, { code }) {
    history.lost();
    draw();
    change.back?.();
    keep();
    if (code !== 'gone') say(change.back ? t("Couldn't change the board. What you typed is still here.") : t("Couldn't change the board. Try again."));
    else if (change.back) say(gone(change.column)); // (else an undo of what someone else changed since)
  },
});

/** Change the block's text: shown at once, made again on the newest text when that changed meanwhile. */
function change(edit, { landed, ...more } = {}) {
  changes.make({ edit, ...more });
  draw({ landed });
  keep();
}
const history = historyOf({ changes: () => changes, change });
/** A card as it is on screen, to find it in a later text. */
const known = (card) => ({ ...card, raw: drawn.split('\n')[card.line] });
/** A change to that card, or nothing when it is gone by then. */
function onCard(card, edit) {
  const was = known(card);
  return (code) => {
    const line = cardNow(code, was);
    return line < 0 ? code : edit(code, line);
  };
}
/** Move a card to number `at` of lane `to`, or nothing when either is gone by then. */
function moveTo(card, to, at) {
  const names = namesIn(drawn);
  return onCard(card, (code, line) => {
    const lane = laneNow(code, names, to);
    return lane < 0 ? code : moveCard(code, line, lane, at);
  });
}

let kept = '';
/** Tell the app what is typed but not in the note yet, and the block's text with that in it: this page can go away at any
 *  moment (the person leaves the note, someone deletes the block). */
function keep() {
  const fields = [...root.querySelectorAll('textarea')].filter((f) => f.value.trim() && f.value !== f.defaultValue).map((f) => f.change());
  const typed = [...changes.waiting, ...fields].map((c) => c.typed).filter(Boolean).join('\n');
  if (!typed && !kept) return;
  kept = typed;
  block.draft(typed, fields.reduce((code, { edit }) => code && edit(code), changes.text()));
}
root.addEventListener('input', keep);

// ---- Typing ----------------------------------------------------------------------------------------------------------

// A field's change() is what is typed in it, as a change to the block's text.

/** The column on screen that was number i when they were called `names`, or what is in its place now. */
const laneFor = (names, i) => lanes[laneNow(drawn, names, i)] || lanes[i] || lanes.at(-1);

/** What Enter and Escape do in a field. (Enter with Shift, too: a card is one line.) */
const onLine = (area, enter, escape) =>
  area.addEventListener('keydown', (e) => {
    if (isEnter(e)) enter();
    else if (isEscape(e)) escape();
    else return;
    e.preventDefault();
    e.stopPropagation();
  });

/** Type in a card. back: what was typed there before and couldn't be saved. */
function edit(node, back) {
  if (typing || (!editable() && back == null)) return;
  const { card } = node;
  const area = grow(el('textarea', { rows: 1, 'aria-label': t('Card'), placeholder: t('Empty cards are removed') }, card.body));
  area.value = back ?? card.body;
  typing = { node };
  const was = known(card);
  const lane = laneOf(node);
  const names = namesIn(drawn);
  const column = lanes[lane].name.textContent;
  area.change = () => {
    const typed = area.value;
    const back = () => {
      const now = [...cards.values()].find((n) => n.card.line === cardNow(drawn, was));
      if (now && !typing) edit(now, typed);
      else typeIn(laneFor(names, lane), typed);
    };
    return { edit: (code) => setTextOf(code, was, laneNow(code, names, lane), typed), ...(typed.trim() ? { typed, column, back } : {}) };
  };
  const finish = (save, focus) => {
    if (typing?.node !== node) return;
    typing = null;
    area.remove();
    node.classList.remove('typing');
    if (!save || area.value.trim() === card.body) {
      draw();
      keep();
    } else {
      const made = area.change();
      change(made.edit, made);
    }
    if (focus) (node.isConnected ? node : [...cards.values()].find((n) => n.card.line === card.line))?.focus();
  };
  onLine(area, () => finish(true, true), () => finish(false, true));
  area.addEventListener('blur', () => finish(true));
  node.classList.add('typing');
  node.append(area);
  if (back != null) return; // (they may be somewhere else by now)
  area.focus();
  area.setSelectionRange(area.value.length, area.value.length);
}

/** The field for a new card in a column, opened if need be, with `text` in it before what is there. */
function typeIn(lane, text = '') {
  if (!lane.field) openField(lane);
  const area = lane.field;
  if (text) {
    area.value = [text, area.value].filter(Boolean).join('\n');
    area.dispatchEvent(new Event('input', { bubbles: true }));
  }
  return area;
}
function openField(lane) {
  const area = grow(el('textarea', { rows: 1, 'aria-label': t('New card in {column}', { column: lane.name.textContent }), placeholder: t('What needs doing?') }));
  area.change = () => {
    const typed = area.value.trim();
    const i = lanes.indexOf(lane);
    const names = namesIn(drawn);
    return { edit: (code) => addCard(code, laneNow(code, names, i), typed), typed, column: lane.name.textContent, back: () => typeIn(laneFor(names, i), typed) };
  };
  const add = () => {
    const made = area.change();
    area.value = '';
    area.dispatchEvent(new Event('input'));
    if (made.typed) change(made.edit, made);
    return !!made.typed;
  };
  const end = (focus) => {
    if (lane.field !== area) return;
    lane.field = null;
    area.remove();
    draw();
    keep();
    if (focus) lane.add.focus();
  };
  onLine(area, () => add() || end(true), () => end(true));
  // (Chromium says so, too, when Escape takes the field away: then what is typed goes.)
  area.addEventListener('blur', () => lane.field === area && (add(), end()));
  lane.field = area;
  lane.add.before(area);
  lane.add.hidden = true;
}

// ---- Dragging and keys -----------------------------------------------------------------------------------------------

const laneOf = (node) => Number(node.closest('.lane').dataset.lane);
sortable({
  root,
  item: '.card',
  list: 'ul',
  zone: '.lane',
  gap: 6,
  canDrag: () => editable() && !typing,
  onTap: (node) => edit(node),
  onDrop: (node, { list, at, ...where }) => {
    const landed = { node, ...where };
    if (!list) return draw({ landed });
    change(moveTo(node.card, laneOf(list), at), { landed });
  },
});
document.addEventListener('keydown', (e) => {
  const way = undoKey(e);
  if (!way || isTyping(e) || !editable()) return;
  e.preventDefault();
  history[way]();
});
root.addEventListener('keydown', (e) => {
  const node = e.target.classList?.contains('card') ? e.target : null;
  if (!node || !editable() || e.ctrlKey || e.metaKey || e.altKey) return;
  const all = [...root.querySelectorAll('.card')];
  const i = all.indexOf(node);
  const { card } = node;
  if (isEnter(e)) edit(node);
  else if (e.key === ' ' && card.done != null) change(onCard(card, (code, line) => setDone(code, line, !card.done)));
  else if (e.key === 'Delete' || e.key === 'Backspace') {
    change(onCard(card, (code, line) => setText(code, line, '')));
    (all[i + 1] || all[i - 1])?.focus();
  } else if (e.shiftKey && e.key.startsWith('Arrow')) {
    const lane = laneOf(node);
    const at = [...node.parentNode.children].indexOf(node);
    const [to, spot] = { ArrowUp: [lane, at - 1], ArrowDown: [lane, at + 1], ArrowLeft: [lane - 1, at], ArrowRight: [lane + 1, at] }[e.key] || [];
    if (!lanes[to] || spot < 0 || (to === lane && spot >= node.parentNode.children.length)) return;
    change(moveTo(card, to, spot));
  } else if (e.key === 'ArrowDown') all[i + 1]?.focus();
  else if (e.key === 'ArrowUp') all[i - 1]?.focus();
  else return;
  e.preventDefault();
  e.stopPropagation();
});

start({
  texts,
  run() {
    onContext(() => {
      changes.heard();
      draw();
      keep();
    });
  },
  again: draw,
});
