// A ```flashcards code block in a note: its cards as a list, and the lines that aren't cards yet. Where the note can be
// edited, cards can be added, changed and deleted here, and each change goes back into the block's text.
import { animate, backIn, button, changesTo, el, historyOf, icon, isEnter, isEscape, place, start, t, tn, undoKey } from 'notes-kit';
import ADD from 'notes-kit/icons/Add';
import DELETE from 'notes-kit/icons/DeleteOutlined';
import BOTH from 'notes-kit/icons/SwapHoriz';
import { block, context, onContext, ui } from 'notes-sdk';
import './base.css';
import { addHalf, addIn, addText, asks, editIn, finish, halfText, parse, sameCard, scriptOf, startOf, toText } from './cards.js';
import { cardFields } from './fields.js';
import './block.css';
import { gapped, rich } from './rich.js';
import { TEXTS } from './texts.js';
import { trouble } from './words.js';

const root = document.getElementById('root');
const FEW = 8; // a long list starts folded, so the note stays readable
const SAY = 8000; // how long the last change can be undone with a button

let all = false;
let rows = new Map(); // what a card says -> its node, so the ones that stay are known in the next text
let first = true;
// The form: { card: the one being changed, or line: the line that becomes one, from: what was in the fields first, node, fields }.
let typing = null;
let made = new Set(); // cards added here: they show in a folded list, too
let deleted = null; // what was taken out a moment ago: { was, now: the text before and after, back(code): puts it in at the end, last: nothing was changed since }
let timer = 0;

const editable = () => !!context().editable;
const keyOf = (c) => `${c.front}\n${c.back}\n${!!c.both}`;

const list = el('ul');
const odds = el('div', { class: 'odd' });
const count = el('span', { class: 'count' });
const foot = el('footer', null, count);
let buttons; // in the foot: { undo, all, add, study }

function draw() {
  const { cards, odd } = parse(changes.text());
  // (When something was done in it, it stays: those words are nowhere else.)
  if (typing && !editable() && !touched(typing)) typing = null;
  // Someone changed the card meanwhile, or took it out: what is being typed stays, as a new one.
  if ((typing?.card && !cards.some((c) => sameCard(c, typing.card))) || (typing?.line && !odd.includes(typing.line))) {
    if (touched(typing)) typing.card = typing.line = null;
    else typing = null;
  }
  if (typing?.line) odd.splice(odd.indexOf(typing.line), 1);
  const fold = !all && cards.length > FEW + 2;
  const next = new Map();
  const nodes = [];
  const times = new Map(); // how often a card is written
  let form = false;
  cards.forEach((card, i) => {
    const own = keyOf(card);
    const n = times.get(own) || 0;
    times.set(own, n + 1);
    const key = n ? `${own}\n${n}` : own;
    const node = rows.get(key) || el('li', { class: first || n || rows.has(own) ? '' : 'in' });
    next.set(key, node);
    if (typing?.card && sameCard(card, typing.card)) {
      if (!form) nodes.push(typing.node);
      form = true;
    } else if (!fold || i < FEW || made.has(own)) {
      // (Only what shows is drawn: a card may have a picture to get.)
      fillRow(node, card);
      nodes.push(node);
    }
  });
  rows = next;
  first = false;
  if (typing && !typing.card) nodes.push(typing.node);
  if (scriptOf(cards)) list.lang = scriptOf(cards);
  place(list, nodes);
  drawOdd(odd);
  count.textContent = deleted ? t('Card deleted') : tn(asks(cards).length, '{n} card', '{n} cards');
  buttons.undo.hidden = !deleted;
  buttons.all.hidden = !fold;
  buttons.add.hidden = !editable() || (!!typing && !typing.card);
  buttons.study.hidden = !cards.length;
  place(root, [nodes.length && list, odd.length && odds, foot]);
  keep();
}

/** The lines that aren't cards yet. A press on one goes on with it. */
function drawOdd(odd) {
  const can = editable();
  // (The same ones stay, with the focus or the finger on them.)
  const now = JSON.stringify([can, odd]);
  if (odds.now === now || !odd.length) return;
  odds.now = now;
  odds.replaceChildren(
    el('p', null, tn(odd.length, 'Not a card yet. Write it as question :: answer', 'Not cards yet. Write them as question :: answer')),
    ...odd.slice(0, 5).map((line) => (can ? el('button', { type: 'button', class: 'line', title: t('Edit card'), onclick: () => open(null, { ...startOf(line), line }) }, line) : el('p', { class: 'line' }, line))),
  );
}

/** Draw a card in its node, unless it is there already. */
function fillRow(node, card) {
  const can = editable();
  node.card = card;
  if (node.can === can) return;
  node.can = can;
  const inside = [
    el('span', { class: 'rich front' }, card.gaps ? gapped(card.front) : rich(card.front)),
    !(card.gaps && !card.back) && (card.both ? el('span', { class: 'way', role: 'img', title: t('Asked both ways'), 'aria-label': t('Asked both ways') }, icon(BOTH)) : el('span', { class: 'way' })),
    card.back && el('span', { class: 'rich back' }, rich(card.back)),
  ];
  const cls = `card${card.gaps ? ' gaps' : ''}${card.back ? '' : ' alone'}`;
  // (A button only where it does something.)
  node.replaceChildren(can ? el('button', { type: 'button', class: cls, title: t('Edit card'), onclick: () => open(card) }, inside) : el('div', { class: cls }, inside));
}

// ---- Changing the text -----------------------------------------------------------------------------------------------

const changes = changesTo({
  read: () => context().code || '',
  write: block.update,
  saved(change, was, now) {
    change.saved?.(was, now); // (first: Ctrl+Z may have been pressed meanwhile, and takes it back at once)
    history.saved(change, was, now);
    keep();
  },
  lost(change, error) {
    history.lost();
    draw();
    ui.toast(trouble(error, t("Couldn't change the card. Try again."))).catch(() => {});
    change.lost?.();
  },
});

/**
 * Change the block's text with edit(code). It shows at once. When someone else changed the text at the same moment, theirs
 * comes first and the edit is made to that. words: what was typed for it; saved(was, now) runs once it is in the note, lost() when it can't be.
 */
function change(edit, more) {
  if (deleted) deleted.last = false;
  changes.make({ edit, ...more });
  draw();
}
const history = historyOf({ changes: () => changes, change, took: () => say(null) });

let homeless = []; // cards that couldn't be saved, with no form to put them back in
let kept = false;
/** Tell the app what is typed here and isn't in the note yet, and the block's text with it: this page can go away at any
 *  moment (the person leaves the note, or closes the app). */
function keep() {
  let code = changes.text();
  if (homeless.length) homeless = homeless.filter((card) => !parse(code).cards.some((c) => sameCard(c, card)));
  const own = typing ? typed(typing) : '';
  const words = [...changes.waiting.map((c) => c.words), ...homeless.map(asText), own].filter(Boolean);
  if (!words.length && !kept) return;
  kept = words.length > 0;
  if (homeless.length) code = addIn(code, homeless);
  block.draft(words.join('\n'), own ? withTyped(code, typing) : code);
}
const asText = (card) => toText(card).trimEnd();
/** Whether something was done in the form. */
function touched({ from, fields: { now } }) {
  return now.front !== from.front || now.back !== from.back || (!!now.both !== !!from.both && !!now.front);
}
/** The words in the form that aren't in the text, as a line for it, or ''. */
function typed(form) {
  const { from, card, fields } = form;
  const { now } = fields;
  if (!touched(form) || fields.empty) return '';
  const next = fields.read();
  if (next) return card && sameCard(next, card) ? '' : asText(next);
  // (Half of a card that is still there holds nothing new.)
  return (!now.front || now.front === from.front) && (!now.back || now.back === from.back) ? '' : halfText(now);
}
/** The text with those words in it, or null when it has no place for them. */
function withTyped(code, { card, line, fields }) {
  const next = fields.read();
  return next ? put(code, { card, line }, next) : addHalf(code, halfText(fields.now), line);
}
/** The text with a card in the place of the one it was, or of the line, or at the end. */
function put(code, { card, line }, next) {
  if (line) return finish(code, line, next);
  return card && parse(code).cards.some((c) => sameCard(c, card)) ? editIn(code, card, next) : addIn(code, [next]);
}

/** Say for a while that a card was deleted, with a button to undo it. */
function say(what) {
  clearTimeout(timer);
  deleted = what;
  if (what) timer = setTimeout(say, SAY, null);
  draw();
}
/** Take a card out, or a line that wasn't one yet, with a way back. */
function remove(card, line) {
  const back = (code) => (card ? addIn(code, [card]) : addText(code, line));
  change((code) => (card ? editIn(code, card, null) : finish(code, line, null)), { saved: (was, now) => say({ was, now, back, last: !changes.waiting.length }) });
}
/** That button. It is about this card, whatever was done since, and the card comes back in any case: at the end, when both lines beside it
 *  are others by now. */
function putBack() {
  const { was, now, back, last } = deleted;
  if (last && backIn(changes.text(), now, was) != null) return history.undo();
  say(null);
  return change((code) => backIn(code, now, was) ?? back(code));
}

// ---- Typing ----------------------------------------------------------------------------------------------------------

/** Open the form for a card, or for a new one (null). start: what to go on with, { front, back, both? } and the `line` it
 *  comes from, if any. quiet: leave the focus where it is. */
function open(card, start = null, quiet = false) {
  if (typing) settle(typing);
  if (typing) {
    // (Half a card is in the form: that comes first.)
    return typing.fields.miss();
  }
  const mine = { card, line: start?.line };
  mine.from = card || (mine.line ? startOf(mine.line) : { front: '', back: '' });
  const fields = cardFields(card, { onInput: keep, onDone: () => save(mine, true), ...(start && { typed: start }) });
  mine.fields = fields;
  const form = el(
    'form',
    {
      class: 'edit',
      novalidate: true,
      'aria-label': card ? t('Edit card') : t('Add a card'),
      onsubmit: (e) => {
        e.preventDefault();
        save(mine, true);
      },
      onkeydown: (e) => {
        if (isEscape(e)) close(true);
        else if (isEnter(e) && (e.ctrlKey || e.metaKey)) save(mine, true);
        else return;
        e.preventDefault();
        e.stopPropagation();
      },
    },
    fields.el,
    el(
      'div',
      { class: 'edit-foot' },
      (card || mine.line) && button(t('Delete'), { icon: DELETE, round: true, onclick: () => (close(), remove(mine.card || card, start?.line)) }),
      el('span', { class: 'space' }),
      button(t('Cancel'), { class: 'text', onclick: () => close(true) }),
      button(card ? t('Save') : t('Add'), { type: 'submit', class: 'tonal' }),
    ),
  );
  // Going elsewhere keeps what was typed, as everywhere in a note.
  form.addEventListener('focusout', (e) => {
    if (form.contains(e.relatedTarget)) return;
    // (Once a press is over: taking the form away would move what is being pressed.)
    if (pressing) pressing.then = () => form.contains(document.activeElement) || settle(mine);
    else settle(mine);
  });
  // A press on anything else in the form doesn't take the focus out of its fields. (Safari gives it to no button or
  // checkbox, so that would look like going elsewhere.)
  form.addEventListener('mousedown', (e) => !e.target.closest('textarea') && e.preventDefault());
  mine.node = el('li', { class: 'typing' }, form);
  typing = mine;
  say(null);
  animate(form, [{ opacity: 0, transform: 'translateY(-4px)' }, { opacity: 1, transform: 'none' }], { duration: 150 });
  if (quiet) return undefined;
  if (mine.line) return fields.miss();
  const { front } = fields;
  front.focus();
  front.setSelectionRange(front.value.length, front.value.length);
  return undefined;
}

/** Take the form away. focus: the person is still here, so the focus goes to the card, or to "Add a card". */
function close(focus = false) {
  if (!typing) return;
  const { card, line } = typing;
  typing = null; // (first: taking the form away takes its focus, too)
  draw();
  if (focus) focusOn(card, line);
}
function focusOn(card, line) {
  const at = card ? rows.get(keyOf(card))?.querySelector('button') : line && [...odds.querySelectorAll('button')].find((b) => b.textContent === line);
  (at || buttons.add).focus({ preventScroll: true });
}

/** Keep what the form says. onward: with the keyboard or its button; then the next new card can be typed. */
function save(mine, onward) {
  if (typing !== mine) return;
  const { card, line, fields } = mine;
  const next = fields.read();
  if (!next) {
    // Enter in an empty form ends adding.
    if (!card && fields.empty) close(true);
    else fields.miss();
    return;
  }
  typing = null;
  if (!card) made.add(keyOf(next));
  if (card && sameCard(card, next)) draw();
  else
    change((code) => put(code, { card, line }, next), {
      words: asText(next),
      // Give the text back. (While the next card is being typed, the app keeps it.)
      lost() {
        if (typing && !typing.fields.empty) return void (homeless.push(next), keep());
        typing = null;
        // (They may be typing somewhere else by now.)
        open(card, { ...next, line }, !document.hasFocus());
      },
    });
  if (onward && card) focusOn(next);
  else if (onward) open(null);
}

/** The focus went elsewhere: keep a whole card, take a form away that nothing was typed in, and leave half a card in it. */
function settle(mine) {
  // (Where the note can only be read by now, it stays in the form.)
  if (typing !== mine || !editable()) return;
  if (!touched(mine) || mine.fields.empty) close();
  else if (mine.fields.read()) save(mine, false);
}

let pressing = null; // while a mouse button or a finger is down: { then: what to do after it }
const letGo = () =>
  setTimeout(() => {
    const { then } = pressing || {};
    pressing = null;
    then?.();
  });
addEventListener('mousedown', () => (pressing ||= {}), true);
addEventListener('mouseup', letGo, true);
// (A press that drags selected words ends with dragend, and one may end in another window.)
addEventListener('dragend', letGo, true);
addEventListener('blur', letGo);

// ---- Keys ------------------------------------------------------------------------------------------------------------

document.addEventListener('keydown', (e) => {
  if (!editable() || e.target.closest?.('textarea')) return;
  // (The editor's own undo knows these changes, too, but it doesn't get keys pressed in here.)
  const way = undoKey(e);
  if (way) {
    e.preventDefault();
    history[way]();
    return;
  }
  const at = e.target.closest?.('.card');
  if (!at || e.ctrlKey || e.metaKey || e.altKey) return;
  const buttons = [...list.querySelectorAll('.card')];
  const i = buttons.indexOf(at);
  if (e.key === 'ArrowDown') buttons[i + 1]?.focus();
  else if (e.key === 'ArrowUp') buttons[i - 1]?.focus();
  else if (e.key === 'Delete' || e.key === 'Backspace') {
    (buttons[i + 1] || buttons[i - 1])?.focus();
    remove(at.closest('li').card);
  } else return;
  e.preventDefault();
});

start({
  texts: TEXTS,
  run() {
    const inFoot = (label, onclick, path) => button(label, { icon: path, class: 'text', onclick });
    buttons = {
      undo: inFoot(t('Undo'), putBack),
      all: inFoot(t('Show all'), () => {
        all = true;
        draw();
      }),
      add: inFoot(t('Add a card'), () => open(null), ADD),
      study: inFoot(t('Study'), () => ui.navigate('/m/flashcards')),
    };
    foot.append(...Object.values(buttons));
    onContext(() => {
      changes.heard();
      draw();
    });
  },
});
