// The person's decks and what they have learnt. A deck is a note with cards in it (cards.js); what was learnt is kept
// with the SDK's storage, so it is the same on all their devices and never in the note, which may be shared.
//
//   storage 'deck:<note id>'  { v: 1, at, n, c: { <ask id>: card }, x: { <ask id>: card }, o, t }
//       at, n   the note's updated_at when it was last read, and how many cards it asks: with these the page can
//               count what is due without reading the note again
//       c, x    the memory of its cards (pack() below), and of cards no longer asked with the time that was
//       o       how the person studies this deck, where that isn't as in OPTIONS
//       t       [day, new cards started on it], for a deck with a limit of its own
//   storage 'days'   { 'YYYY-MM-DD': [answers, new cards started, reviews known, reviews, seconds] }
//   storage 'prefs'  { newPerDay, keep }
//   (each also has `_`, the mark of the save that wrote it: see createDoc())
//
// createStore() takes the SDK's notes and storage, so decks.test.js can hand it its own.
import { addCards, asks, cardsIn, editCard, LANGUAGE, parse, sameCard, scriptOf, topicsOf, toText } from './cards.js';
import { dayOf, daysBetween, dayStart, KEEP, known, REVIEW } from './fsrs.js';
import { seedOf } from './session.js';

const PREFIX = 'deck:';
export const NEW_PER_DAY = 20;
/** How a deck is studied unless the person chose otherwise.
 *    way     which side is asked (cards.js WAYS)
 *    ask     'show' the answer, 'choose' from four, 'type' it, or 'grow': choose at first, type what was learnt
 *    fresh   how many of the day's new cards may be from this deck; null for any number
 *    order   new cards as in the 'note' or 'mixed'
 *    front, back   the language to read each side aloud in: a code like 'fr', '' for none, 'auto' to go by its letters
 *    aloud   what is read by itself: '' for nothing, 'answer' when it shows, or 'both' sides as they come up */
export const OPTIONS = { way: 'written', ask: 'show', fresh: null, order: 'note', front: 'auto', back: 'auto', aloud: '' };
// Cards taken out of a note keep their memory this long, in case they come back.
const KEEP_REMOVED = 90 * 86400;
const KEEP_DAYS = 400;
// Longer on one card is a break, not studying.
const MOST_SECONDS = 60;
// A copy this old is read again before it is written, so what was studied on two devices adds up...
const FRESH_FOR = 3_000;
// ...and before it is studied, in case another device was used meanwhile.
const LOOK_AGAIN = 30_000;
const RETRY = [2_000, 5_000, 15_000, 30_000];
const AT_ONCE = 6;

// ---- One card's memory, as stored ------------------------------------------------------------------------------------

const short = (x, places) => Number(x.toFixed(places));
/** [state, step, due, last, s, d, reps, lapses, sum]; sum: the answer's hash, to find a card again whose question changed. */
export const pack = (c, sum) => [c.state, c.step, c.due, c.last, short(c.s, 4), short(c.d, 3), c.reps, c.lapses, sum];
export const unpack = ([state, step, due, last, s, d, reps, lapses]) => ({ state, step, due, last, s, d, reps, lapses });
const STATE = 0;
const STEP = 1;
const DUE = 2;
const LAST = 3;
const STABILITY = 4;
const LAPSES = 7;
const SUM = 8;
const LEFT = 9; // in `x`: when the card left the note
// A card the person set aside isn't asked. Its step says so, whatever its state; one never studied has state 0.
const ASIDE = -1;
const isAside = (e) => e[STEP] === ASIDE;
// Forgotten this often and still not known for three weeks: a difficult card.
const HARD_AFTER = 4;
export const LONG = 21;
const isHard = (e) => e[LAPSES] >= HARD_AFTER && e[STABILITY] < LONG;

// ---- A deck's memory (plain values in, plain values out) -------------------------------------------------------------

const empty = () => ({ v: 1, at: null, n: 0, c: {}, x: {} });

function groupBy(items, keyOf) {
  const out = new Map();
  for (const i of items) {
    const key = keyOf(i);
    if (out.has(key)) out.get(key).push(i);
    else out.set(key, [i]);
  }
  return out;
}

const nameOf = (a) => `${a.plain} ${a.sum}`;
/** The deck's memory once its note asks `list`: cards that are gone are put aside, ones that are back (or whose question
 *  was corrected) get theirs back. `here`: the plain ids of cards that are in the note, asked or not. `had`: the names
 *  (nameOf) of what was asked before, where that is known: those cards aren't another one that was corrected. */
export function reconcile(value, list, at, now, here = new Set(), had = new Set()) {
  const old = { ...empty(), ...value };
  const entriesOf = (map, live) => Object.entries(map).map(([id, e]) => ({ plain: id.split('.')[0], e, live }));
  const entries = [...entriesOf(old.c, true), ...entriesOf(old.x, false)];
  const asking = groupBy(entries, (i) => i.plain);
  const c = {};
  const x = {};
  const give = (ask, entry) => {
    if (!entry) return;
    entry.taken = true;
    c[ask.id] = [...entry.e.slice(0, SUM), ask.sum];
  };
  const find = (a, test) => asking.get(a.plain)?.find((i) => !i.taken && test(i));
  // The same question and answer, wherever the card is now; then the same question, its answer edited.
  for (const a of list) give(a, find(a, (i) => i.e[SUM] === a.sum));
  const isNew = (a) => !c[a.id] && !had.has(nameOf(a));
  for (const a of list) if (isNew(a)) give(a, find(a, (i) => i.live));
  // One card with this answer is gone and one is new: its question was edited. (First the same way round. Then any: a card
  // asked both ways that got several lines is written as two.)
  for (const key of [(plain, sum) => (plain[0] === '~' ? '~' : '') + sum, (plain, sum) => sum]) {
    const gone = groupBy(entries.filter((i) => i.live && !i.taken), (i) => key(i.plain, i.e[SUM]));
    for (const [k, asked] of groupBy(list.filter(isNew), (a) => key(a.plain, a.sum))) {
      const left = gone.get(k);
      if (asked.length === 1 && left?.length === 1) give(asked[0], left[0]);
    }
  }
  for (const { plain, e, live, taken } of entries) {
    if (taken || (!live && now - e[LEFT] > KEEP_REMOVED && !here.has(plain))) continue;
    x[x[plain] ? `${plain}.${e[SUM]}` : plain] = live ? [...e, now] : e;
  }
  return { ...old, at, n: list.length, c, x };
}

/** { total, learnt, learning, due, fresh, aside, hard, next }: next is when the next card comes back, or null. */
export function count(value, now) {
  return countOf(Object.values(value.c), value.n, now);
}
/** The same for some cards of a deck: `n` of them, of which `entries` are kept. */
export function countOf(entries, n, now) {
  const c = { total: n, learnt: 0, learning: 0, due: 0, fresh: Math.max(0, n - entries.length), aside: 0, hard: 0, next: null };
  for (const e of entries) {
    if (isAside(e)) {
      c.aside++;
      c.total--;
      continue;
    }
    c[e[STATE] === REVIEW ? 'learnt' : 'learning']++;
    if (isHard(e)) c.hard++;
    if (e[DUE] <= now) c.due++;
    else if (!c.next || e[DUE] < c.next) c.next = e[DUE];
  }
  c.total = Math.max(0, c.total);
  return c;
}

/** Days studied in a row, up to today or yesterday. */
export function streak(days, now) {
  let n = 0;
  for (let back = days[dayOf(now)] ? 0 : 1; days[dayOf(dayStart(now, -back) + 3600)]; back++) n++;
  return n;
}

// ---- Values on the server --------------------------------------------------------------------------------------------

/**
 * One stored value that changes here and maybe on another device. change(fn) applies fn to the copy here at once and
 * saves it; when that copy may be old, the server's is read first and the changes not saved yet are made to it.
 * onState(error?) runs when a save worked or failed.
 */
function createDoc({ storage, key, start, wait, onState }) {
  let changes = []; // functions made to doc.value that the server hasn't got yet
  let running = null;
  let timer = null;
  let tries = 0;
  let read = 0; // when the copy here was last known to be the server's
  let edits = 0;
  let unsure = null; // a save that failed: { mark, n }, what it was marked with and how many changes it had
  const later = (ms) => {
    clearTimeout(timer);
    timer = wait(() => doc.flush(), ms);
  };
  /** The server's value, or null when it has none. */
  const take = (stored) => {
    const { _: mark, ...value } = stored ?? start();
    // Only the answer to that save got lost: its changes mustn't be made twice.
    if (unsure && mark === unsure.mark) changes = changes.slice(unsure.n);
    unsure = null;
    doc.value = changes.reduce((v, fn) => fn(v), value);
    read = Date.now();
  };
  const doc = {
    key,
    value: null, // null until loaded
    stamp: null, // the server's updated_at for it; null when nothing is stored
    get pending() {
      return changes.length > 0 || !!running;
    },
    /** Get the server's value, unless the one here is it; `stamp` is the server's updated_at now, or null. */
    async sync(stamp) {
      if (doc.pending || (doc.value && doc.stamp === stamp)) return;
      const before = edits;
      const value = stamp ? await storage.get(key, null) : null;
      if (edits !== before) return; // changed meanwhile, and so read again when that was saved
      take(value);
      doc.stamp = stamp;
    },
    change(fn) {
      doc.value = fn(doc.value ?? start());
      changes.push(fn);
      edits++;
      if (!running) later(0);
    },
    /** Save now. Resolves once it has been tried; a failure is tried again on its own. */
    async flush() {
      clearTimeout(timer);
      timer = null;
      if (running) await running;
      if (!changes.length || running) return;
      running = save();
      await running;
    },
  };
  async function save() {
    try {
      if (unsure || Date.now() - read > FRESH_FOR) take(await storage.get(key, null));
      const n = changes.length; // (more may come meanwhile)
      if (n) {
        const mark = Math.random().toString(36).slice(2, 10);
        try {
          doc.stamp = (await storage.set(key, { ...doc.value, _: mark })).updated_at;
        } catch (e) {
          unsure = { mark, n };
          throw e;
        }
        changes = changes.slice(n);
        read = Date.now();
      }
      tries = 0;
      running = null;
      if (changes.length) later(0);
      onState();
    } catch (e) {
      running = null;
      // (Full storage doesn't get better by itself; the next answer tries again.)
      if (e.code !== 'storage_full') later(RETRY[Math.min(tries++, RETRY.length - 1)]);
      onState(e);
    }
  }
  return doc;
}

// ---- The store -------------------------------------------------------------------------------------------------------

async function eachAtOnce(items, fn) {
  const rest = [...items];
  await Promise.all(
    Array.from({ length: Math.min(AT_ONCE, rest.length) }, async () => {
      while (rest.length) await fn(rest.shift());
    }),
  );
}

/**
 * onChange() runs whenever something to show changed; onState(error?) when a save worked or failed, with why something
 * isn't saved yet, if anything. Times are in seconds, as in fsrs.js.
 */
export function createStore({ notes, storage, onChange = () => {}, onState = () => {}, clock = () => Date.now() / 1000, wait = setTimeout }) {
  // note id -> { id, title, note, doc, state: 'loading' | 'ready' | 'failed', and once its text was read: text, read (its
  // updated_at), cards, topics, script, asks, way (the way round of these) }
  const decks = new Map();
  const problems = new Map(); // key -> why its value isn't saved
  const newDoc = (key, start) =>
    createDoc({
      storage,
      key,
      start,
      wait,
      onState(e) {
        if (e) problems.set(key, e);
        else problems.delete(key);
        onState(store.problem);
        // Saving works again: don't let the others wait.
        if (!e) for (const doc of allDocs()) if (problems.has(doc.key)) doc.flush();
      },
    });
  const days = newDoc('days', () => ({}));
  const prefs = newDoc('prefs', () => ({}));

  const deckFor = (note) => {
    let deck = decks.get(note.id);
    if (!deck) decks.set(note.id, (deck = { id: note.id, doc: newDoc(PREFIX + note.id, empty), asks: null, topics: [], script: null, read: null, state: 'loading' }));
    deck.note = note;
    deck.title = note.title?.trim() || '';
    return deck;
  };

  /** Read the note's cards, unless the ones here are up to date, and see to it that the deck's memory is about them.
   *  `whole` is the note with its text, if that is at hand. */
  async function readCards(deck, whole = null) {
    let had = [];
    if (!deck.asks || (whole ? whole.updated_at > deck.read : deck.note.updated_at !== deck.read)) {
      const note = whole || (await notes.get(deck.id));
      had = deck.asks || [];
      deck.text = note.content || '';
      deck.cards = cardsIn(note.content);
      deck.topics = topicsOf(deck.cards);
      deck.script = scriptOf(deck.cards);
      deck.way = null;
      deck.read = note.updated_at;
      deck.note = { ...deck.note, updated_at: note.updated_at, ...(note.permission && { permission: note.permission }) };
    }
    askAgain(deck);
    const { value } = deck.doc;
    if (value.at !== deck.read || value.n !== deck.asks.length) deck.doc.change(reconciled(deck, had));
  }

  /** What the deck asks, the way round it is set to now. */
  function askAgain(deck) {
    const { way } = optionsOf(deck);
    if (deck.way === way) return;
    deck.asks = asks(deck.cards, way);
    deck.way = way;
  }
  function reconciled({ asks: list, cards, read }, before = []) {
    const here = new Set(asks(cards, 'both').map((a) => a.plain));
    const had = new Set(before.map(nameOf));
    return (v) => reconcile(v, list, read, clock(), here, had);
  }

  let looked = 0; // when the server was last asked what it has
  const optionsOf = (deck) => ({ ...OPTIONS, ...deck.doc.value?.o });
  const today = () => dayOf(clock());
  const allDocs = () => [days, prefs, ...[...decks.values()].map((d) => d.doc)];
  /** { key: updated_at } of what the server has. */
  async function stamps() {
    const { items } = await storage.list();
    looked = Date.now();
    return new Map(items.map((i) => [i.key, i.updated_at]));
  }

  const store = {
    /** The decks, most recently changed note first (pinned ones before), as the app lists notes. */
    list: () => [...decks.values()],
    get: (id) => decks.get(id),
    get newPerDay() {
      return prefs.value?.newPerDay ?? NEW_PER_DAY;
    },
    setNewPerDay(n) {
      prefs.change((v) => ({ ...v, newPerDay: n }));
      onChange();
    },
    /** How likely a card should be known when it comes back. */
    get keep() {
      return prefs.value?.keep ?? KEEP;
    },
    setKeep(keep) {
      prefs.change((v) => ({ ...v, keep }));
      onChange();
    },
    get days() {
      return days.value || {};
    },
    /** Answers not on the server yet. */
    get unsaved() {
      return allDocs().some((d) => d.pending);
    },
    /** The error that keeps something from being saved, or null. */
    get problem() {
      return [...problems.values()][0] || null;
    },
    /** How many more new cards may start today, in all decks together. */
    get freshLeft() {
      return Math.max(0, store.newPerDay - (store.days[today()]?.[1] || 0));
    },
    /** How many of them may be from this deck. */
    freshFor(deck) {
      const { fresh } = optionsOf(deck);
      const [day, started] = deck.doc.value?.t || [];
      return fresh == null ? store.freshLeft : Math.min(store.freshLeft, Math.max(0, fresh - (day === today() ? started : 0)));
    },
    counts: (deck) => count(deck.doc.value || empty(), clock()),
    /** What there is to study today in some decks: { due, fresh, next }. */
    ready(list) {
      let [due, fresh, next] = [0, 0, null];
      for (const deck of list) {
        const c = store.counts(deck);
        due += c.due;
        fresh += Math.min(c.fresh, store.freshFor(deck));
        if (c.next && (!next || c.next < next)) next = c.next;
      }
      return { due, fresh: Math.min(fresh, store.freshLeft), next };
    },

    options: optionsOf,
    /** Study this deck another way. */
    setOptions(deck, changed) {
      deck.doc.change((v) => {
        const o = Object.fromEntries(Object.entries({ ...v.o, ...changed }).filter(([k, x]) => k in OPTIONS && x !== OPTIONS[k]));
        return { ...v, o };
      });
      if (deck.cards && deck.way !== optionsOf(deck).way) {
        askAgain(deck);
        deck.doc.change(reconciled(deck));
      }
      onChange();
    },

    /** What the person knows of one ask: { state: 'new' | 'due' | 'learning' | 'learnt' | 'aside', hard, card }. */
    know(deck, id) {
      const e = deck.doc.value?.c[id];
      if (!e) return { state: 'new', hard: false, card: null };
      const card = e[STATE] ? unpack(e) : null;
      const state = isAside(e) ? 'aside' : e[DUE] <= clock() ? 'due' : e[STATE] === REVIEW ? 'learnt' : 'learning';
      return { state, hard: state !== 'aside' && isHard(e), card };
    },
    /** The counts of some of a deck's asks. */
    countsOf(deck, list) {
      const { c } = deck.doc.value;
      return countOf(list.map((a) => c[a.id]).filter(Boolean), list.length, clock());
    },
    /** Change what is known of some asks: 'aside' and 'back', 'known' (already, without studying them) or 'over' (start
     *  over as new). Gives a function that undoes it. */
    mark(deck, list, how) {
      const now = clock();
      const before = new Map(list.map((a) => [a.id, deck.doc.value.c[a.id]]));
      const put = (make) => {
        deck.doc.change((v) => {
          const c = { ...v.c };
          for (const a of list) {
            const e = make(a, c[a.id]);
            if (e) c[a.id] = e;
            else delete c[a.id];
          }
          return { ...v, c, at: v.at === deck.read ? v.at : null };
        });
        onChange();
      };
      const blank = (a) => [0, ASIDE, 0, 0, 0, 0, 0, 0, a.sum];
      const step = (e, to) => e.map((x, i) => (i === STEP ? to : x));
      put(
        {
          aside: (a, e) => (e ? step(e, ASIDE) : blank(a)),
          back: (a, e) => (e && isAside(e) ? (e[STATE] ? step(e, 0) : null) : e),
          known: (a) => pack(known(now, seedOf(a.id, null)), a.sum),
          over: () => null,
        }[how],
      );
      return () => put((a) => before.get(a.id));
    },

    /** How many cards come back on each of the next `n` days; what is late counts as today. */
    forecast(n) {
      const at = clock();
      const out = Array(n).fill(0);
      for (const deck of decks.values()) {
        for (const e of Object.values(deck.doc.value?.c || {})) {
          if (!e[STATE] || isAside(e)) continue;
          const day = daysBetween(at, e[DUE]);
          if (day < n) out[day]++;
        }
      }
      return out;
    },
    /** All cards by how well they are known: { fresh, learning, learnt, long, aside }; long: for three weeks and more. */
    states() {
      const out = { fresh: 0, learning: 0, learnt: 0, long: 0, aside: 0 };
      for (const deck of decks.values()) {
        const { c, n } = deck.doc.value || empty();
        const all = Object.values(c);
        out.fresh += Math.max(0, n - all.length);
        for (const e of all) out[isAside(e) ? 'aside' : e[STATE] !== REVIEW ? 'learning' : e[STABILITY] >= LONG ? 'long' : 'learnt']++;
      }
      return out;
    },

    /** Change the text of a deck's note with edit(content). Resolves with the text that was changed: maybe a newer one
     *  than the one here, when someone else wrote in the note. */
    async write(deck, edit) {
      let was = '';
      const changed = await notes.change({ id: deck.id, content: deck.text, updated_at: deck.read }, ({ content }) => {
        was = content || '';
        const next = edit(was);
        return next === was ? null : { content: next };
      });
      // (It is written: reading the cards again needs nothing more from the server, so it can't fail now.)
      if (changed.updated_at !== deck.read) {
        await readCards(deck, { ...deck.note, ...changed });
        onChange();
      }
      return was;
    },
    /** Write a card another way, or take it out of the note (null). What was learnt goes along. When it was changed or
     *  taken out elsewhere meanwhile, `next` is written as a new card. Resolves with { map, before, there }: Map(ask id ->
     *  the ask it is now, or null), the note's text before, and whether the card was still there. */
    async edit(deck, card, next) {
      const { asks: list, cards } = deck;
      const was = cards.findIndex((c) => sameCard(c, card));
      const mine = list.filter((a) => a.pair === was);
      let there = true;
      const before = await store.write(deck, (content) => {
        there = cardsIn(content).some((c) => sameCard(c, card));
        if (there) return editCard(content, card, next);
        return next ? addCards(content, [next], card.topic) : content;
      });
      // (Asked both ways over several lines: written as two cards, one for each way.)
      const now = next ? parse(toText(next)).cards : [];
      const of = (c) => deck.asks.filter((a) => a.pair === deck.cards.findIndex((x) => sameCard(x, c)));
      const theirs = now.length ? of(now[0]) : [];
      const map = new Map();
      for (const back of [false, true]) {
        const own = back && now.length > 1 ? of(now[1]) : theirs.filter((a) => a.reverse === back);
        const old = mine.filter((a) => a.reverse === back);
        // The same question, then the same answer, then the ones left in their order.
        for (const same of [(a, b) => a.id === b.id, (a, b) => a.sum === b.sum, () => true]) {
          for (const a of old) {
            const i = map.has(a.id) ? -1 : own.findIndex((b) => same(a, b));
            if (i >= 0) map.set(a.id, own.splice(i, 1)[0]);
          }
        }
        for (const a of old) if (!map.has(a.id)) map.set(a.id, null);
      }
      // (Found again by itself when its question or its answer stayed the same; here both may be new.)
      const moved = [...map].filter(([id, a]) => a && a.id !== id);
      if (moved.length) {
        deck.doc.change((v) => {
          const c = { ...v.c };
          const x = { ...v.x };
          for (const [id, a] of moved) {
            if (c[a.id] || !x[id]) continue;
            c[a.id] = [...x[id].slice(0, SUM), a.sum];
            delete x[id];
          }
          return { ...v, c, x };
        });
      }
      onChange();
      return { map, before, there };
    },

    /** Find the decks, and read what changed since the last time. Resolves with the error of a deck that couldn't be
     *  read, or null. */
    async load() {
      const found = new Map();
      for (const fence of ['```', '~~~']) {
        for (let at = 0, total = 1; at < total; ) {
          const page = await notes.list({ query: fence + LANGUAGE, limit: 50, offset: at });
          total = page.notes.length ? page.total : 0;
          at += page.notes.length;
          for (const note of page.notes) found.set(note.id, note);
        }
      }
      const kept = await stamps();
      const before = new Map(decks);
      decks.clear();
      for (const [id, note] of found) {
        if (before.has(id)) decks.set(id, before.get(id));
        deckFor(note);
      }
      const sync = (doc) => doc.sync(kept.get(doc.key) ?? null);
      await Promise.all([sync(days), sync(prefs)]);
      onChange();
      let error = null;
      await eachAtOnce([...decks.values()], async (deck) => {
        try {
          // (Told that this was a lot at once: leave the others for later.)
          if (error?.code === 'rate_limited') throw error;
          await sync(deck.doc);
          // (Also when another device has been through this text already, but the cards here are of the one before.)
          if (deck.doc.value.at !== deck.note.updated_at || (deck.asks && deck.read !== deck.note.updated_at)) await readCards(deck);
          deck.state = 'ready';
        } catch (e) {
          error = error?.code === 'rate_limited' ? error : e;
          if (deck.state !== 'ready') deck.state = 'failed';
          deck.error = e;
        }
        onChange();
      });
      return error;
    },

    /** Look for what was studied on another device, unless that was done a moment ago. */
    async refresh() {
      const docs = allDocs();
      if (docs.every((d) => d.value) && Date.now() - looked < LOOK_AGAIN) return;
      const kept = await stamps();
      await eachAtOnce(docs, (doc) => doc.sync(kept.get(doc.key) ?? null));
    },

    /** One note as a deck, for the side panel: `note` is a whole note. */
    async loadNote(note) {
      const deck = deckFor(note);
      await store.refresh();
      await readCards(deck, note);
      deck.state = 'ready';
      onChange();
      return deck;
    },

    /** Decks with their cards read, for session.js gather(). Leaves out a deck that can't be read, if others can. */
    async open(list) {
      let error = null;
      // (Asked for before what is known of it came: get that first.)
      const kept = list.every((deck) => deck.doc.value) ? null : await stamps();
      await eachAtOnce(list, async (deck) => {
        try {
          if (!deck.doc.value) await deck.doc.sync(kept.get(deck.doc.key) ?? null);
          await readCards(deck);
        } catch (e) {
          error = e;
        }
      });
      const read = list.filter((deck) => deck.asks && deck.doc.value);
      if (error && !read.length) throw error;
      return read.map((deck) => {
        const { c } = deck.doc.value;
        const wanted = deck.asks.filter((a) => !c[a.id] || !isAside(c[a.id]));
        const { order } = optionsOf(deck);
        return { id: deck.id, asks: wanted, cards: new Map(wanted.filter((a) => c[a.id]).map((a) => [a.id, unpack(c[a.id])])), fresh: store.freshFor(deck), mixed: order === 'mixed' };
      });
    },

    /** Keep an answer (what session.answer() returned). */
    record({ item, before, after, seconds = 0 }) {
      keep(item, after, after, before ? 0 : 1);
      studied(1, { before, after, seconds });
      onChange();
    },
    /** Take an answer back. */
    takeBack({ item, before, after, seconds = 0 }) {
      keep(item, before, after, before ? 0 : -1);
      studied(-1, { before, after, seconds });
      onChange();
    },

    /** Save now what is still waiting to be saved. */
    flush: () => Promise.all(allDocs().map((d) => d.flush())),
  };

  /** Give a card the memory `card`, or none. `after` is what the answer made of it; `started` 1 when that was its first,
   *  -1 when that is taken back. */
  function keep({ deck: id, ask }, card, after, started) {
    const deck = decks.get(id);
    if (!deck) return; // (its note was deleted a moment ago)
    const { read, way } = deck;
    const day = today();
    deck.doc.change((v) => {
      // (It may be made again to a newer value: another device can have asked the card since...)
      if (v.c[ask.id]?.[LAST] > after.last) return v;
      const c = { ...v.c };
      if (card) c[ask.id] = pack(card, ask.sum);
      else delete c[ask.id];
      const same = v.at === read && (v.o?.way || OPTIONS.way) === way;
      const t = started ? [day, Math.max(0, (v.t?.[0] === day ? v.t[1] : 0) + started)] : v.t;
      // (...or read a newer note, whose cards may be others: then go through them once more.)
      return { ...v, c, ...(t && { t }), at: same ? read : null };
    });
  }

  /** Count an answer for the day, or take it off again. */
  function studied(sign, { before, after, seconds }) {
    const day = today();
    const review = before?.state === REVIEW;
    const more = [1, before ? 0 : 1, review && after.state === REVIEW ? 1 : 0, review ? 1 : 0, Math.round(Math.min(seconds, MOST_SECONDS))];
    days.change((v) => {
      const now = more.map((x, i) => Math.max(0, (v[day]?.[i] || 0) + sign * x));
      const all = Object.entries({ ...v, [day]: now }).filter(([, [k]]) => k);
      return Object.fromEntries(all.sort(([x], [y]) => (x < y ? -1 : 1)).slice(-KEEP_DAYS));
    });
  }

  return store;
}
