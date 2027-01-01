// The side panel: the open note's cards. Study them here, add, change or look one up, or turn pairs the note already has
// (a table of words, "word - meaning" lines) into cards.
import { button, el, hideSnack, keepFocus, makeNotice, oncePerFrame, pageLife, place, retrying, start, t, tn } from 'notes-kit';
import ADD from 'notes-kit/icons/Add';
import PLAY from 'notes-kit/icons/PlayArrowOutlined';
import SETTINGS from 'notes-kit/icons/Tune';
import { notes, onContext, storage, ui } from 'notes-sdk';
import './base.css';
import { addCards, asks, findPairs } from './cards.js';
import { openCard } from './cardform.js';
import { createCardList } from './cardlist.js';
import { createStore } from './decks.js';
import { cardFields } from './fields.js';
import './panel.css';
import { dueAndNew, now } from './parts.js';
import { createSession, gather } from './session.js';
import { deckSettings } from './settings.js';
import { wake } from './speech.js';
import { startStudy } from './study.js';
import { TEXTS } from './texts.js';
import { list, noneLeft, relative, trouble } from './words.js';

const root = document.getElementById('root');
// (hold: drawing makes new buttons.)
const drawSoon = oncePerFrame(() => draw(), { hold: true });
const unsaved = () => (store.problem ? trouble(store.problem, t("Your answers aren't saved yet. Trying again…")) : '');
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
let load = null; // reads it
let deck = null; // the open note as a deck, once it was read
let study = null;
let missed = false; // whether a newer version of the note came while studying
let saving = null; // the note a card is being added to
let cards = null; // the list of them (cardlist.js)

// ---- The note --------------------------------------------------------------------------------------------------------

/** The app told which note is open, or of a new version of it. */
function opened({ note }) {
  if (note && note.id !== id) {
    missed = false; // (that was about the note before)
    leave();
    load?.stop();
    id = note.id;
    deck = null;
    load = retrying(() => read(note.id), { first: 5_000, most: 300_000, onChange: drawSoon });
    cards?.stop();
    cards = createCardList({ store, deck: () => deck, onOpen: (card) => openCard({ store, deck, card, canWrite: canWrite() }) });
    hideSnack();
    fields.fill(null);
    draw();
  }
  if (note) load();
}

async function read(mine) {
  if (mine !== id) return;
  // (The cards that are being asked have to stay as they are.)
  missed = !!study;
  if (missed) return;
  const note = await notes.get(mine);
  if (mine !== id || saving === id || deck?.read > note.updated_at) return;
  const made = await store.loadNote(note);
  if (mine === id) deck = made;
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
  if (missed) load();
}

// ---- Drawing ---------------------------------------------------------------------------------------------------------

const notice = makeNotice();
const parts = { top: el('div'), form: el('div'), offer: el('div'), head: el('div'), cards: el('div') };

function draw() {
  if (study) return;
  place(root, [notice.el, ...Object.values(parts)]);
  if (!deck) {
    place(parts.top, load?.error ? [el('p', { class: 'muted' }, trouble(load.error, t("Couldn't read this note. Trying again…")))] : [0, 1, 2].map(() => el('div', { class: 'skeleton row' })));
    for (const p of [parts.form, parts.offer, parts.head, parts.cards]) place(p, []);
    return;
  }
  notice.show(unsaved());
  keepFocus(root, drawDeck);
}

function drawDeck() {
  const c = store.counts(deck);
  const fresh = Math.min(c.fresh, store.freshFor(deck));
  const ready = c.due + fresh > 0;
  const some = deck.cards.length > 0;
  place(parts.top, [
    c.total > 0 &&
      el(
        'section',
        { class: 'summary' },
        el('p', { tabIndex: -1 }, ready ? list(dueAndNew(c.due, fresh)) : c.next ? t('Next cards {when}', { when: relative(c.next, now()) }) : noneLeft(store.newPerDay)),
        button(ready ? t('Study') : t('Practise'), { icon: PLAY, class: ready ? 'primary' : '', 'data-key': 'study', onclick: begin }),
      ),
  ]);
  place(parts.form, [canWrite() && form]);
  addButton.disabled = !!saving;
  place(parts.offer, [canWrite() && offer(pairsIn(deck))]);
  place(parts.head, [
    some
      ? el('header', { class: 'cards-head' }, el('h2', null, tn(deck.cards.length, '{n} card', '{n} cards')), button(t('How to study this deck'), { icon: SETTINGS, round: true, 'data-key': 'settings', onclick: () => deckSettings(store, deck) }))
      : !canWrite() && el('p', { class: 'muted' }, t('This note has no cards.')),
  ]);
  place(parts.cards, [some && cards.node]);
  cards.draw();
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
    button(tn(pairs.length, 'Make {n} card', 'Make {n} cards'), { class: 'tonal', disabled: !!saving, 'data-key': 'offer', onclick: () => write((content) => addCards(content, pairs)) }),
  );
}

// ---- Adding a card ---------------------------------------------------------------------------------------------------

let fields;
let addButton;
let form = null;

/** Made once the language is known. */
function makeForm() {
  fields = cardFields(null, { onDone: () => form.requestSubmit(), named: false });
  addButton = button(t('Add'), { icon: ADD, type: 'submit', class: 'tonal', 'data-key': 'add' });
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

start({
  texts: TEXTS,
  run() {
    makeForm();
    onContext(opened);
    pageLife({ leave: store.flush, back: () => load?.(), online: store.flush });
    // The next card may be due by now.
    setInterval(drawSoon, 60_000);
  },
});
