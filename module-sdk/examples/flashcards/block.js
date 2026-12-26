// A ```flashcards code block in a note: its cards as a list, and the lines that aren't cards yet. Where the note can be
// edited, cards can be added, changed and deleted here, and each change goes back into the block's text.
import { addIn, asks, editIn, parse, sameCard, scriptOf } from './cards.js';
import { animate, el, gapped, icon, isEscape, place, rich } from './dom.js';
import { cardFields } from './fields.js';
import { block, connect, context, onContext, ui } from './notes-sdk.js';
import { setLanguage, t, tn, trouble } from './words.js';

const root = document.getElementById('root');
const FEW = 8; // a long list starts folded, so the note stays readable
const SAY = 8000; // how long the last change can be undone with a button

let all = false;
let rows = new Map(); // what a card says -> its node, so the ones that stay are known in the next text
let first = true;
let typing = null; // the form: { card: the one being changed, or null for a new one, node, fields }
let made = new Set(); // cards added here: they show in a folded list, too
let said = null; // { text, undo }: the last change
let timer = 0;

const editable = () => !!context().editable;
const keyOf = (c) => `${c.front}\n${c.back}\n${!!c.both}`;

const list = el('ul');
const odds = el('div', { class: 'odd' });
const count = el('span', { class: 'count' });
const button = (label, onclick) => el('button', { class: 'button text', type: 'button', onclick }, label);
const undoButton = button('', () => said?.undo());
const allButton = button('', () => {
  all = true;
  draw();
});
const addButton = button('', () => open(null));
const studyButton = button('', () => ui.navigate('/m/flashcards'));
const foot = el('footer', null, count, undoButton, allButton, addButton, studyButton);

function draw() {
  const { code = '' } = context();
  const { cards, odd } = parse(code);
  if (typing && !editable()) typing = null;
  // Someone changed the card meanwhile, or took it out: what is being typed stays, as a new one.
  if (typing?.card && !cards.some((c) => sameCard(c, typing.card))) typing.card = null;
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
  odds.replaceChildren(
    ...(odd.length ? [el('p', null, tn(odd.length, 'Not a card yet. Write it as question :: answer', 'Not cards yet. Write them as question :: answer')), ...odd.slice(0, 5).map((line) => el('p', { class: 'line' }, line))] : []),
  );
  count.textContent = said?.text || tn(asks(cards).length, '{n} card', '{n} cards');
  undoButton.hidden = !said?.undo;
  allButton.hidden = !fold;
  addButton.hidden = !editable() || (!!typing && !typing.card);
  studyButton.hidden = !cards.length;
  const parts = [nodes.length && list, odd.length && odds, foot].filter(Boolean);
  place(root, parts);
}

/** Draw a card in its node, unless it is there already. */
function fillRow(node, card) {
  const can = editable();
  node.card = card;
  if (node.can === can) return;
  node.can = can;
  const inside = [
    el('span', { class: 'rich front' }, card.gaps ? gapped(card.front) : rich(card.front)),
    !(card.gaps && !card.back) && (card.both ? el('span', { class: 'way', role: 'img', title: t('Asked both ways'), 'aria-label': t('Asked both ways') }, icon('both')) : el('span', { class: 'way' })),
    card.back && el('span', { class: 'rich back' }, rich(card.back)),
  ];
  const cls = `card${card.gaps ? ' gaps' : ''}${card.back ? '' : ' alone'}`;
  // (A button only where it does something.)
  node.replaceChildren(can ? el('button', { type: 'button', class: cls, title: t('Edit card'), onclick: () => open(card) }, inside) : el('div', { class: cls }, inside));
}

// ---- Changing the text -----------------------------------------------------------------------------------------------

const done = []; // { code, next } of the changes made here, for Ctrl+Z

/** Wait for a text that isn't `code`, but not long. */
const newer = (code) =>
  new Promise((then) => {
    let stop = null;
    const end = () => {
      clearTimeout(late);
      stop?.();
      then();
    };
    const late = setTimeout(end, 800);
    stop = onContext((c) => c.code !== code && setTimeout(end));
  });

/**
 * Change the block's text with edit(code). It shows at once. When someone else changed the text at the same moment, theirs
 * comes first and the edit is made to that. Resolves with { code, next }, and rejects when it can't be saved.
 */
async function change(edit) {
  for (let left = 4; ; left--) {
    const { code = '' } = context();
    const next = edit(code);
    if (next === code) return { code, next };
    const sent = block.update(next);
    draw();
    try {
      await sent;
      done.push({ code, next });
      return { code, next };
    } catch (e) {
      draw();
      if (e.code !== 'conflict' || !left) throw e;
      await newer(code);
    }
  }
}

function say(text, undo) {
  clearTimeout(timer);
  said = text ? { text, undo } : null;
  if (said) timer = setTimeout(() => say(null), SAY);
  draw();
}

const failed = (e) => ui.toast(trouble(e, t("Couldn't change the card. Try again."))).catch(() => {});

/** Take a card out, with a way back. */
async function remove(card) {
  close();
  try {
    const { code, next } = await change((now) => editIn(now, card, null));
    if (next === code) return;
    say(t('Card deleted'), () => {
      say(null);
      change((now) => (now === next ? code : addIn(now, [card]))).catch(failed);
    });
  } catch (e) {
    failed(e);
  }
}

// ---- Typing ----------------------------------------------------------------------------------------------------------

/** Open the form for a card, or for a new one (null). `typed`: a card that couldn't be saved, to go on with. */
function open(card, typed = null) {
  if (!editable()) return;
  if (typing) settle(typing);
  if (typing) {
    // (Half a card is in the form: that comes first.)
    typing.fields.miss();
    return;
  }
  const mine = { card };
  const fields = cardFields(card, { onDone: () => save(mine, true), ...(typed && { typed }) });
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
        else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) save(mine, true);
        else return;
        e.preventDefault();
        e.stopPropagation();
      },
    },
    fields.el,
    el('div', { class: 'edit-foot' }, card && el('button', { class: 'icon-button', type: 'button', 'aria-label': t('Delete'), title: t('Delete'), onclick: () => remove(mine.card || card) }, icon('delete')), el('span', { class: 'space' }), button(t('Cancel'), () => close(true)), el('button', { class: 'button tonal', type: 'submit' }, card ? t('Save') : t('Add'))),
  );
  // Going elsewhere keeps what was typed, as everywhere in a note.
  form.addEventListener('focusout', (e) => {
    if (!form.contains(e.relatedTarget)) settle(mine);
  });
  // A press on anything else in the form doesn't take the focus out of its fields. (Safari gives it to no button or
  // checkbox, so that would look like going elsewhere.)
  form.addEventListener('mousedown', (e) => !e.target.closest('textarea') && e.preventDefault());
  mine.node = el('li', { class: 'typing' }, form);
  typing = mine;
  clearTimeout(timer);
  said = null;
  draw();
  animate(form, [{ opacity: 0, transform: 'translateY(-4px)' }, { opacity: 1, transform: 'none' }], { duration: 150 });
  const { front } = fields;
  front.focus();
  front.setSelectionRange(front.value.length, front.value.length);
}

/** Take the form away. focus: the person is still here, so the focus goes to the card, or to "Add a card". */
function close(focus = false) {
  if (!typing) return;
  const { card } = typing;
  typing = null; // (first: taking the form away takes its focus, too)
  draw();
  if (focus) focusOn(card);
}
const focusOn = (card) => ((card && rows.get(keyOf(card))?.querySelector('button')) || addButton).focus({ preventScroll: true });

/** Keep what the form says. onward: with the keyboard or its button; then the next new card can be typed. */
async function save(mine, onward) {
  if (typing !== mine) return;
  const { card, fields } = mine;
  const next = fields.read();
  if (!next) {
    // Enter in an empty form ends adding.
    if (!card && fields.empty) close(true);
    else fields.miss();
    return;
  }
  typing = null;
  if (!card) made.add(keyOf(next));
  const saving = card && sameCard(card, next) ? null : change((code) => (card && parse(code).cards.some((c) => sameCard(c, card)) ? editIn(code, card, next) : addIn(code, [next])));
  if (!saving) draw();
  if (onward && card) focusOn(next);
  else if (onward) open(null);
  try {
    await saving;
  } catch (e) {
    failed(e);
    // Give the text back, unless the next card is being typed.
    if (typing && !typing.fields.empty) return;
    typing = null;
    open(card, next);
  }
}

/** The focus went elsewhere: keep a whole card, forget an empty form, and leave half a card where it is. */
function settle(mine) {
  if (typing !== mine) return;
  if (mine.fields.read()) save(mine, false);
  else if (mine.fields.empty) close();
}

// ---- Keys ------------------------------------------------------------------------------------------------------------

document.addEventListener('keydown', (e) => {
  if (!editable() || e.target.closest?.('textarea')) return;
  // (The editor's own undo knows these changes, too, but it doesn't get keys pressed in here.)
  if (e.key.toLowerCase() === 'z' && !e.shiftKey && (e.ctrlKey || e.metaKey)) {
    e.preventDefault();
    const last = done.pop();
    if (last?.next !== context().code) return; // changed elsewhere since
    clearTimeout(timer);
    said = null;
    // (Or changed at this very moment: then theirs stays.)
    change((now) => (now === last.next ? last.code : now)).then(({ code, next }) => next !== code && done.pop(), failed);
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

connect().then(({ language }) => {
  setLanguage(language);
  undoButton.textContent = t('Undo');
  allButton.textContent = t('Show all');
  addButton.append(icon('add'), t('Add a card'));
  studyButton.textContent = t('Study');
  onContext(draw);
});
