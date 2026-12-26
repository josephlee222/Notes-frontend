// A ```kanban code block drawn as a small board (lanes.js reads its text). Where the note can be edited, cards can be
// dragged, ticked, typed in and added, and each change goes back into the block's text.
import { isLate } from './board.js';
import { plain } from './checklist.js';
import { grow, h, icon, isEnter, isEscape, reduced } from './dom.js';
import { dragging, sortable } from './drag.js';
import { dayText, speak, speaksEnglish, t } from './i18n.js';
import { addCard, lineNow, moveCard, parse, setDone, setText, setTextOf } from './lanes.js';
import { measure, slide } from './motion.js';
import { block, connect, context, onContext, ui } from './notes-sdk.js';

const root = document.getElementById('board');
let lanes = []; // the nodes of the columns
let cards = new Map(); // what a card says -> its node, so the ones that stay are known in the next text
let typing = null; // the card whose text is being typed: { node }
let drawn = ''; // the text on screen: a card's `line` counts in it
let first = true;

const editable = () => !!context().editable;

function draw({ landed } = {}) {
  if (dragging() || typing) return;
  const { code = '' } = context();
  const still = first || reduced();
  const before = !still && measure(cards.values(), root.querySelectorAll('ul'), landed);
  const parsed = parse(code);
  drawn = code;
  const next = new Map();
  while (lanes.length > parsed.length) lanes.pop().node.remove();
  parsed.forEach((lane, i) => {
    if (!lanes[i]) root.append((lanes[i] = makeLane(i)).node);
    const { name, count, list, empty, add } = lanes[i];
    name.textContent = lane.name ?? t('Cards');
    count.textContent = lane.cards.length;
    empty.hidden = !!lane.cards.length;
    empty.textContent = t('No cards');
    add.hidden = !editable() || lanes[i].adding;
    add.lastChild.textContent = t('Add a card');
    let prev = null;
    for (const card of lane.cards) {
      let key = card.body;
      while (next.has(key)) key += '\n'; // the same words twice
      const node = cards.get(key) || makeCard();
      next.set(key, node);
      update(node, card);
      const place = prev ? prev.nextSibling : list.firstChild;
      if (node !== place) list.insertBefore(node, place);
      prev = node;
    }
  });
  for (const [key, node] of cards) if (!next.has(key)) node.remove();
  cards = next;
  first = false;
  if (!still) slide(cards.values(), before, { landed: landed?.node });
}

function makeLane(i) {
  const lane = {
    name: h('span', { class: 'name' }),
    count: h('span', { class: 'count' }),
    list: h('ul', {}),
    empty: h('p', {}),
    add: h('button', { type: 'button', class: 'add', onclick: () => startAdding(i) }, icon('add'), h('span', {})),
  };
  lane.node = h('section', { class: 'lane', 'data-lane': i }, h('h2', {}, lane.name, lane.count), lane.empty, lane.list, lane.add);
  return lane;
}

function makeCard() {
  const check = h('input', { type: 'checkbox', onchange: () => change((code) => setDone(code, node.card.line, check.checked)) });
  const text = h('span', { class: 'text' });
  const due = h('time', {});
  const node = h('li', { class: 'card' }, check, text, due);
  node.parts = { check, text, due };
  return node;
}
function update(node, card) {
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

const done = []; // { code, next } of the changes made here, for Ctrl+Z

/** Change the block's text: shown at once, taken back when the app can't. */
function change(edit, landed) {
  const { code } = context();
  const next = edit(code);
  if (next !== code) {
    done.push({ code, next });
    block.update(next).catch((e) => {
      // (A conflict: someone else typed in it at the same time. What they wrote shows now.)
      if (e.code !== 'conflict') ui.toast(t("Couldn't change the board. Try again.")).catch(() => {});
      draw();
    });
  }
  draw({ landed });
}

// ---- Typing ----------------------------------------------------------------------------------------------------------

function edit(node) {
  if (!editable() || typing) return;
  const { card } = node;
  const area = grow(h('textarea', { rows: 1, 'aria-label': t('Card'), placeholder: t('Empty cards are removed') }));
  area.value = card.body;
  typing = { node };
  const was = { ...card, raw: context().code.split('\n')[card.line] };
  const lane = laneOf(node);
  const finish = (save, focus) => {
    if (typing?.node !== node) return;
    typing = null;
    area.remove();
    node.classList.remove('typing');
    if (!save || area.value.trim() === card.body) draw();
    else change((code) => setTextOf(code, was, lane, area.value)); // (others may have changed the block meanwhile)
    if (focus) (node.isConnected ? node : [...cards.values()].find((n) => n.card.line === card.line))?.focus();
  };
  area.addEventListener('keydown', (e) => {
    if (isEnter(e)) finish(true, true);
    else if (isEscape(e)) finish(false, true);
    else return;
    e.preventDefault();
    e.stopPropagation();
  });
  area.addEventListener('blur', () => finish(true));
  node.classList.add('typing');
  node.append(area);
  area.focus();
  area.setSelectionRange(area.value.length, area.value.length);
}

function startAdding(i) {
  const lane = lanes[i];
  lane.adding = true;
  const area = grow(h('textarea', { rows: 1, 'aria-label': t('New card in {column}', { column: lane.name.textContent }), placeholder: t('What needs doing?') }));
  const add = () => {
    const text = area.value.trim();
    area.value = '';
    area.dispatchEvent(new Event('input'));
    if (text) change((code) => addCard(code, i, text));
    return !!text;
  };
  const end = (focus) => {
    if (!lane.adding) return;
    lane.adding = false;
    area.remove();
    draw();
    if (focus) lane.add.focus();
  };
  area.addEventListener('keydown', (e) => {
    if (isEnter(e)) {
      if (!add()) end(true);
    } else if (isEscape(e)) end(true);
    else return;
    e.preventDefault();
    e.stopPropagation();
  });
  // (Chromium says so, too, when Escape takes the field away: then what is typed goes.)
  area.addEventListener('blur', () => lane.adding && (add(), end()));
  lane.add.before(area);
  lane.add.hidden = true;
  area.focus();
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
    const to = laneOf(list);
    const { line } = node.card;
    change((code) => {
      if (code === drawn) return moveCard(code, line, to, at);
      // Someone else changed the block during the drag: the same card and the same column, or nothing.
      const now = lineNow(code, drawn.split('\n')[line], line);
      return now >= 0 && parse(code)[to]?.name === parse(drawn)[to].name ? moveCard(code, now, to, at) : code;
    }, landed);
  },
});
// (The editor's own undo knows these changes, too, but it doesn't get keys pressed in here.)
document.addEventListener('keydown', (e) => {
  if (e.key.toLowerCase() !== 'z' || e.shiftKey || !(e.ctrlKey || e.metaKey) || e.target.closest?.('textarea') || !editable()) return;
  e.preventDefault();
  const last = done.pop();
  if (last?.next !== context().code) return; // changed elsewhere since
  change(() => last.code);
  done.pop();
});
root.addEventListener('keydown', (e) => {
  const node = e.target.classList?.contains('card') ? e.target : null;
  if (!node || !editable() || e.ctrlKey || e.metaKey || e.altKey) return;
  const all = [...root.querySelectorAll('.card')];
  const i = all.indexOf(node);
  const { line } = node.card;
  if (isEnter(e)) edit(node);
  else if (e.key === ' ' && node.card.done != null) change((code) => setDone(code, line, !node.card.done));
  else if (e.key === 'Delete' || e.key === 'Backspace') {
    change((code) => setText(code, line, ''));
    (all[i + 1] || all[i - 1])?.focus();
  } else if (e.shiftKey && e.key.startsWith('Arrow')) {
    const lane = laneOf(node);
    const at = [...node.parentNode.children].indexOf(node);
    const [to, place] = { ArrowUp: [lane, at - 1], ArrowDown: [lane, at + 1], ArrowLeft: [lane - 1, at], ArrowRight: [lane + 1, at] }[e.key] || [];
    if (!lanes[to] || place < 0 || (to === lane && place >= node.parentNode.children.length)) return;
    change((code) => moveCard(code, line, to, place));
    node.focus();
  } else if (e.key === 'ArrowDown') all[i + 1]?.focus();
  else if (e.key === 'ArrowUp') all[i - 1]?.focus();
  else return;
  e.preventDefault();
  e.stopPropagation();
});

connect().then(async ({ language }) => {
  // (Drawn before the language's words are there, so the block opens at its own height. How it writes dates is known.)
  const spoken = speak(language);
  onContext(() => draw());
  await spoken;
  if (!speaksEnglish()) draw();
});
