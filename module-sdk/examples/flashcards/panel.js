// The side panel: the open note's cards. Study them here, add one, or turn pairs the note already has (a table of
// words, "word - meaning" lines) into cards.
import { addCards, asks, cardsIn, findPairs } from './cards.js';
import { createStore, unpack } from './decks.js';
import { el, icon, isComposing, oncePerFrame, rich } from './dom.js';
import { REVIEW } from './fsrs.js';
import { connect, notes, onContext, storage, ui } from './notes-sdk.js';
import { createSession, gather } from './session.js';
import { startStudy } from './study.js';
import { list, noneLeft, relative, setLanguage, t, tn, trouble } from './words.js';

const root = document.getElementById('root');
const now = () => Date.now() / 1000;
const drawSoon = oncePerFrame(() => draw());
const unsaved = () => store.problem && trouble(store.problem, t("Your answers aren't saved yet. Trying again…"));
const store = createStore({
  notes,
  storage,
  onChange: drawSoon,
  onState() {
    study?.unsaved(unsaved());
    drawSoon();
  },
});

let id = null; // the open note
let latest = null; // as the app last told of it: { id, permission, updated_at }
let note = null; // as last read
let problem = null;
let study = null;
let stale = null; // a newer version of the note came while studying
let saving = null; // the note a card is being added to
let again = 0;
let tries = 0;
let drawn = new Set(); // cards shown before, so only new ones move in

// ---- The note --------------------------------------------------------------------------------------------------------

async function load(open) {
  latest = open;
  clearTimeout(again);
  if (open.id !== id) {
    leave();
    id = open.id;
    note = problem = null;
    drawn = new Set();
    form.reset();
    draw();
  } else if (study) {
    stale = open;
    return;
  }
  stale = null;
  try {
    const read = await notes.get(open.id);
    if (open.id !== id || saving === id) return;
    await store.loadNote(read);
    if (open.id !== id || note?.updated_at > read.updated_at) return;
    note = read;
    problem = null;
    tries = 0;
  } catch (e) {
    if (open.id !== id) return;
    if (!note) problem = e;
    if (e.code !== 'locked') again = setTimeout(() => load(latest), e.code === 'rate_limited' ? 60_000 : Math.min(5_000 * 2 ** tries++, 300_000));
  }
  drawSoon();
}

/** Change the note's text with fn(content) and show what comes of it. */
async function write(fn) {
  const mine = id;
  saving = mine;
  draw();
  try {
    const changed = await notes.change(note, (n) => ({ content: fn(n.content) }));
    if (mine === id) note = changed;
    await store.loadNote(changed);
    return true;
  } catch (e) {
    ui.toast(trouble(e, t("Couldn't add the card. Try again.")));
    return false;
  } finally {
    saving = null;
    drawSoon();
  }
}

// ---- Studying --------------------------------------------------------------------------------------------------------

let opening = false;
async function begin() {
  if (opening) return;
  opening = true;
  const deck = store.get(id);
  try {
    await store.refresh().catch(() => {}); // (Go on with what is here.)
    const c = store.counts(deck);
    const practice = !(c.due || (c.fresh && store.freshLeft)); // nothing to ask today
    const session = createSession({ ...gather(await store.open([deck]), { now: now(), fresh: store.freshLeft, practice }), practice });
    if (deck.id !== id) return;
    document.body.classList.add('studying');
    study = startStudy(root, { session, store, scriptOf: () => deck.script, onExit: leave, ending: () => ({ next: store.counts(deck).next }) });
    study.unsaved(unsaved());
  } catch (e) {
    ui.toast(trouble(e, t("Couldn't open the cards. Try again.")));
  } finally {
    opening = false;
  }
}

function leave() {
  if (!study) return;
  study.stop();
  study = null;
  document.body.classList.remove('studying');
  store.flush();
  draw();
  root.querySelector('.summary p')?.focus({ preventScroll: true }); // (not a button: the key that left may still be down)
  if (stale) load(stale);
}

// ---- Drawing ---------------------------------------------------------------------------------------------------------

const parts = { notice: el('div'), top: el('div'), form: el('div'), offer: el('div'), cards: el('div') };

function draw() {
  if (study) return;
  if (!parts.top.isConnected) root.replaceChildren(...Object.values(parts));
  const fill = (part, ...nodes) => part.replaceChildren(...nodes.flat().filter(Boolean));
  if (!note) {
    fill(parts.top, problem ? el('p', { class: 'muted' }, trouble(problem, t("Couldn't read this note. Trying again…"))) : [0, 1, 2].map(() => el('div', { class: 'skeleton row' })));
    for (const p of [parts.form, parts.offer, parts.cards]) fill(p);
    return;
  }
  const deck = store.get(id);
  const c = store.counts(deck);
  const fresh = Math.min(c.fresh, store.freshLeft);
  const ready = c.due + fresh;
  const focus = document.activeElement?.dataset?.key;
  fill(parts.notice, unsaved() && el('p', { class: 'unsaved', role: 'status' }, unsaved()));
  fill(
    parts.top,
    c.total > 0 &&
      el(
        'section',
        { class: 'summary' },
        el('p', { tabIndex: -1 }, ready ? list([c.due && t('{n} due', { n: c.due }), fresh && t('{n} new', { n: fresh })]) : c.next ? t('Next cards {when}', { when: relative(c.next, now()) }) : noneLeft(store.newPerDay)),
        el('button', { class: `button ${ready ? 'primary' : ''}`, type: 'button', 'data-key': 'study', onclick: begin }, icon('play'), ready ? t('Study') : t('Practise')),
      ),
  );
  const canWrite = note.permission !== 'view';
  if (canWrite !== !!parts.form.firstChild) fill(parts.form, canWrite && form);
  addButton.disabled = !!saving;
  const cards = cardsIn(note.content);
  const all = asks(cards);
  const have = new Set(all.map((a) => a.id));
  const pairs = canWrite ? findPairs(note.content).filter((p) => !have.has(asks([p])[0]?.id)) : [];
  fill(parts.offer, pairs.length > 0 && offer(pairs));
  const { value } = deck.doc;
  const fronts = new Map(all.filter((a) => !a.reverse).map((a) => [a.pair, a.id]));
  const items = cards.map((card, i) => cardRow(card, fronts.get(i), value)).filter(Boolean);
  fill(parts.cards, cards.length ? [el('h2', null, tn(have.size, '{n} card', '{n} cards')), el('ul', { class: 'cards' }, items)] : !canWrite && el('p', { class: 'muted' }, t('This note has no cards.')));
  if (focus) root.querySelector(`[data-key="${focus}"]`)?.focus({ preventScroll: true });
}

/** A card, and where its forward side is in the schedule. (One without an id is in the note twice.) */
function cardRow(card, ask, value) {
  if (!ask) return null;
  const kept = value.c[ask];
  const m = kept && unpack(kept);
  const state = !m ? t('New') : m.due <= now() ? t('Due') : m.state === REVIEW ? relative(m.due, now()) : t('Learning');
  const isNew = drawn.size > 0 && !drawn.has(ask);
  drawn.add(ask);
  return el(
    'li',
    { class: isNew ? 'in' : '' },
    el('div', { class: 'sides' }, el('div', { class: 'rich' }, rich(card.front)), el('div', { class: 'rich back' }, rich(card.back))),
    card.both && el('span', { class: 'both', title: t('Asked both ways'), role: 'img', 'aria-label': t('Asked both ways') }, icon('both')),
    el('span', { class: `chip${m && m.due <= now() ? ' due' : ''}` }, state),
  );
}

/** Pairs in the note's own text. */
function offer(pairs) {
  return el(
    'section',
    { class: `offer${parts.offer.firstChild ? '' : ' in'}` }, // (moves in when it first appears)
    el('p', null, tn(pairs.length, 'This note has a pair that can be a card:', 'This note has {n} pairs that can be cards:')),
    el('p', { class: 'muted' }, pairs.slice(0, 3).map((p) => `${p.front} · ${p.back}`).map((line) => el('span', null, line)), pairs.length > 3 && el('span', null, '…')),
    el('button', { class: 'button tonal', type: 'button', disabled: !!saving, 'data-key': 'offer', onclick: () => write((content) => addCards(content, pairs)) }, tn(pairs.length, 'Make {n} card', 'Make {n} cards')),
  );
}

// ---- Adding a card ---------------------------------------------------------------------------------------------------

const input = (props) => el('input', { class: 'field', type: 'text', maxLength: 1000, autocomplete: 'off', ...props });
let front;
let back;
let both;
let addButton;
let form = null;

/** Made once the language is known. */
function makeForm() {
  front = input({ placeholder: t('Front'), 'aria-label': t('Front'), enterkeyhint: 'next' });
  back = input({ placeholder: t('Back'), 'aria-label': t('Back'), enterkeyhint: 'done' });
  both = el('input', { type: 'checkbox' });
  addButton = el('button', { class: 'button tonal', type: 'submit', 'data-key': 'add' }, icon('add'), t('Add'));
  form = el(
    'form',
    {
      class: 'add-card',
      'aria-label': t('Add a card'),
      onsubmit: async (e) => {
        e.preventDefault();
        const card = { front: front.value.trim(), back: back.value.trim(), both: both.checked };
        if (saving || !card.front) return front.focus();
        if (!card.back) return back.focus();
        front.value = back.value = '';
        front.focus(); // for the next one
        if (await write((content) => addCards(content, [card]))) return undefined;
        // Give the text back, unless the next card is being typed.
        if (!front.value && !back.value) [front.value, back.value] = [card.front, card.back];
        return undefined;
      },
    },
    front,
    back,
    el('div', { class: 'form-foot' }, el('label', { class: 'check' }, both, el('span', null, t('Ask both ways'))), addButton),
  );
  // Enter goes from the front to the back, then adds the card; not while an input method uses it.
  front.onkeydown = back.onkeydown = (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    if (isComposing(e)) return;
    if (e.target === front && !back.value.trim()) back.focus();
    else form.requestSubmit();
  };
}

// ---- Start -----------------------------------------------------------------------------------------------------------

connect()
  .then(({ language }) => {
    setLanguage(language);
    makeForm();
    onContext((c) => c.note && load(c.note));
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible') store.flush();
      else if (latest) load(latest);
    });
    addEventListener('online', () => store.flush());
    // The next card may be due by now.
    setInterval(drawSoon, 60_000);
    // Escape closes the panel (notes-sdk.js), but not one an input method uses, nor holding down the one that ended a
    // sitting.
    addEventListener('keydown', (e) => e.key === 'Escape' && (e.repeat || isComposing(e)) && e.preventDefault(), true);
  })
  .catch(() => root.replaceChildren(el('p', null, 'Open this page from the Notes app.')));
