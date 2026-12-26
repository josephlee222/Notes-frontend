// The side panel: the open note's cards. Study them here, add, change or look one up, or turn pairs the note already has
// (a table of words, "word - meaning" lines) into cards.
import { addCards, asks, findPairs } from './cards.js';
import { openCard } from './cardform.js';
import { createCardList } from './cardlist.js';
import { createStore } from './decks.js';
import { el, icon, isComposing, oncePerFrame } from './dom.js';
import { cardFields } from './fields.js';
import { connect, notes, onContext, storage, ui } from './notes-sdk.js';
import { iconButton, now } from './parts.js';
import { createSession, gather } from './session.js';
import { deckSettings } from './settings.js';
import { wake } from './speech.js';
import { startStudy } from './study.js';
import { hideSnack } from './ui.js';
import { list, noneLeft, relative, setLanguage, t, tn, trouble } from './words.js';

const root = document.getElementById('root');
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
let deck = null; // the open note as a deck, once it was read
let problem = null;
let study = null;
let stale = null; // a newer version of the note came while studying
let saving = null; // the note a card is being added to
let again = 0;
let tries = 0;
let cards = null; // the list of them (cardlist.js)

// ---- The note --------------------------------------------------------------------------------------------------------

async function load(open) {
  latest = open;
  clearTimeout(again);
  if (open.id !== id) {
    stale = null; // (that was about the note before)
    leave();
    id = open.id;
    deck = problem = null;
    cards?.stop();
    cards = createCardList({ store, deck: () => deck, onOpen: (card) => openCard({ store, deck, card, canWrite: canWrite() }) });
    hideSnack();
    fields.fill(null);
    draw();
  } else if (study) {
    stale = open;
    return;
  }
  stale = null;
  try {
    const read = await notes.get(open.id);
    if (open.id !== id || saving === id || deck?.read > read.updated_at) return;
    const opened = await store.loadNote(read);
    if (open.id !== id) return;
    deck = opened;
    problem = null;
    tries = 0;
  } catch (e) {
    if (open.id !== id) return;
    if (!deck) problem = e;
    if (e.code !== 'locked') again = setTimeout(() => load(latest), e.code === 'rate_limited' ? 60_000 : Math.min(5_000 * 2 ** tries++, 300_000));
  }
  drawSoon();
}

const canWrite = () => deck.note.permission !== 'view';

/** Change the note's text with fn(content) and show what comes of it. */
async function write(fn) {
  saving = id;
  draw();
  try {
    await store.write(deck, fn);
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
  if (opening || !deck) return;
  opening = true;
  if (store.options(deck).aloud === 'both') wake();
  const mine = deck;
  try {
    await store.refresh().catch(() => {}); // (Go on with what is here.)
    const at = now();
    const { due, fresh } = store.ready([mine]);
    const open = await store.open([mine]);
    let gathered = gather(open, { now: at, fresh: store.freshLeft, practice: !(due + fresh) });
    const practice = !(due + fresh) || !(gathered.main.length + gathered.waiting.length); // nothing to ask today
    if (practice) gathered = gather(open, { now: at, practice });
    const session = createSession({ ...gathered, practice, keep: store.keep });
    if (mine !== deck || study) return;
    document.body.classList.add('studying');
    study = startStudy(root, { session, store, onExit: leave, ending: () => ({ next: store.counts(mine).next }) });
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

const parts = { notice: el('div'), top: el('div'), form: el('div'), offer: el('div'), head: el('div'), cards: el('div') };

function draw() {
  if (study) return;
  if (!parts.top.isConnected) root.replaceChildren(...Object.values(parts));
  const fill = (part, ...nodes) => part.replaceChildren(...nodes.flat().filter(Boolean));
  if (!deck) {
    fill(parts.top, problem ? el('p', { class: 'muted' }, trouble(problem, t("Couldn't read this note. Trying again…"))) : [0, 1, 2].map(() => el('div', { class: 'skeleton row' })));
    for (const p of [parts.form, parts.offer, parts.head, parts.cards]) fill(p);
    return;
  }
  const c = store.counts(deck);
  const fresh = Math.min(c.fresh, store.freshFor(deck));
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
  if (canWrite() !== !!parts.form.firstChild) fill(parts.form, canWrite() && form);
  addButton.disabled = !!saving;
  fill(parts.offer, canWrite() && offer(pairsIn(deck)));
  const some = deck.cards.length > 0;
  fill(
    parts.head,
    some
      ? el('header', { class: 'cards-head' }, el('h2', null, tn(deck.cards.length, '{n} card', '{n} cards')), iconButton('settings', t('How to study this deck'), () => deckSettings(store, deck), { 'data-key': 'settings' }))
      : !canWrite() && el('p', { class: 'muted' }, t('This note has no cards.')),
  );
  if (some !== !!parts.cards.firstChild || (some && parts.cards.firstChild !== cards.node)) fill(parts.cards, some && cards.node);
  cards.draw();
  if (focus && document.activeElement?.dataset?.key !== focus) root.querySelector(`[data-key="${CSS.escape(focus)}"]`)?.focus({ preventScroll: true });
}

/** Pairs in the note's own text that aren't cards yet. (Looked for once: the text stays the same between two drawings.) */
let looked = { text: null, pairs: [] };
function pairsIn({ text, cards: have }) {
  if (looked.text !== text) {
    const ids = new Set(asks(have).map((a) => a.id));
    looked = { text, pairs: findPairs(text).filter((p) => !ids.has(asks([p])[0]?.id)) };
  }
  return looked.pairs;
}

function offer(pairs) {
  if (!pairs.length) return null;
  return el(
    'section',
    { class: `offer${parts.offer.firstChild ? '' : ' in'}` }, // (moves in when it first appears)
    el('p', null, tn(pairs.length, 'This note has a pair that can be a card:', 'This note has {n} pairs that can be cards:')),
    el('p', { class: 'muted' }, pairs.slice(0, 3).map((p) => `${p.front} · ${p.back}`).map((line) => el('span', null, line)), pairs.length > 3 && el('span', null, '…')),
    el('button', { class: 'button tonal', type: 'button', disabled: !!saving, 'data-key': 'offer', onclick: () => write((content) => addCards(content, pairs)) }, tn(pairs.length, 'Make {n} card', 'Make {n} cards')),
  );
}

// ---- Adding a card ---------------------------------------------------------------------------------------------------

let fields;
let addButton;
let form = null;

/** Made once the language is known. */
function makeForm() {
  fields = cardFields(null, { onDone: () => form.requestSubmit() });
  addButton = el('button', { class: 'button tonal', type: 'submit', 'data-key': 'add' }, icon('add'), t('Add'));
  form = el(
    'form',
    {
      class: 'add-card',
      'aria-label': t('Add a card'),
      novalidate: true,
      onsubmit: async (e) => {
        e.preventDefault();
        const card = fields.read();
        if (saving || !card) return fields.miss();
        fields.fill(null);
        fields.front.focus(); // for the next one
        // Give the text back when it can't be saved, unless the next card is being typed.
        if (!(await write((content) => addCards(content, [card]))) && fields.empty) fields.fill(card);
        return undefined;
      },
    },
    fields.el.filter((x) => x !== fields.both),
    el('div', { class: 'form-foot' }, fields.both, el('span', { class: 'space' }), addButton),
  );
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
