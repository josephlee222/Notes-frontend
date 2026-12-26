// The person's decks and what they have learnt. A deck is a note with cards in it (cards.js); what was learnt is kept
// with the SDK's storage, so it is the same on all their devices and never in the note, which may be shared.
//
//   storage 'deck:<note id>'  { v: 1, at, n, c: { <ask id>: card }, x: { <ask id>: card } }
//       at, n   the note's updated_at when it was last read, and how many cards it asks: with these the page can
//               count what is due without reading the note again
//       c, x    the memory of its cards (pack() below), and of cards no longer in the note with the time they left
//   storage 'days'   { 'YYYY-MM-DD': [answers, new cards started] }
//   storage 'prefs'  { newPerDay }
//   (each also has `_`, the mark of the save that wrote it: see createDoc())
//
// createStore() takes the SDK's notes and storage, so decks.test.js can hand it its own.
import { asks, cardsIn, LANGUAGE, scriptOf } from './cards.js';
import { dayOf, dayStart, REVIEW } from './fsrs.js';

const PREFIX = 'deck:';
export const NEW_PER_DAY = 20;
// Cards taken out of a note keep their memory this long, in case they come back.
const KEEP_REMOVED = 90 * 86400;
const KEEP_DAYS = 400;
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
const LAST = 3;
const SUM = 8;
const LEFT = 9; // in `x`: when the card left the note

// ---- A deck's memory (plain values in, plain values out) -------------------------------------------------------------

const empty = () => ({ v: 1, at: null, n: 0, c: {}, x: {} });

function groupBy(items, keyOf) {
  const out = new Map();
  for (const i of items) out.set(keyOf(i), [...(out.get(keyOf(i)) || []), i]);
  return out;
}

/** The deck's memory once its note asks `list`: cards that are gone are put aside, ones that are back (or whose question
 *  was corrected) get theirs back. */
export function reconcile(value, list, at, now) {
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
  for (const a of list) if (!c[a.id]) give(a, find(a, (i) => i.live));
  // One card with this answer is gone and one is new: its question was edited.
  const key = (plain, sum) => (plain[0] === '~' ? '~' : '') + sum;
  const gone = groupBy(entries.filter((i) => i.live && !i.taken), (i) => key(i.plain, i.e[SUM]));
  for (const [k, asked] of groupBy(list.filter((a) => !c[a.id]), (a) => key(a.plain, a.sum))) {
    const left = gone.get(k);
    if (asked.length === 1 && left?.length === 1) give(asked[0], left[0]);
  }
  for (const { plain, e, live, taken } of entries) {
    if (taken || (!live && now - e[LEFT] > KEEP_REMOVED)) continue;
    x[x[plain] ? `${plain}.${e[SUM]}` : plain] = live ? [...e, now] : e;
  }
  return { ...old, at, n: list.length, c, x };
}

/** { total, learnt, learning, due, fresh, next }: next is when the next card comes back, or null. */
export function count(value, now) {
  const all = Object.values(value.c);
  const review = all.filter((e) => e[0] === REVIEW);
  const later = all.filter((e) => e[2] > now).map((e) => e[2]);
  return {
    total: value.n,
    learnt: review.length,
    learning: all.length - review.length,
    due: all.length - later.length,
    fresh: Math.max(0, value.n - all.length),
    next: later.length ? Math.min(...later) : null,
  };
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
  const decks = new Map(); // note id -> { id, title, note, doc, asks, script, state: 'loading' | 'ready' | 'failed' }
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
    if (!deck) decks.set(note.id, (deck = { id: note.id, doc: newDoc(PREFIX + note.id, empty), asks: null, script: null, read: null, state: 'loading' }));
    deck.note = note;
    deck.title = note.title?.trim() || '';
    return deck;
  };

  /** Read the note's cards, unless the ones here are up to date, and see to it that the deck's memory is about them.
   *  `whole` is the note with its text, if that is at hand. */
  async function readCards(deck, whole = null) {
    if (!deck.asks || (whole ? whole.updated_at > deck.read : deck.note.updated_at !== deck.read)) {
      const note = whole || (await notes.get(deck.id));
      const cards = cardsIn(note.content);
      deck.asks = asks(cards);
      deck.script = scriptOf(cards);
      deck.read = note.updated_at;
      deck.note = { ...deck.note, updated_at: note.updated_at };
    }
    const { asks: list, read } = deck;
    const known = deck.doc.value;
    if (known.at !== read || known.n !== list.length) deck.doc.change((v) => reconcile(v, list, read, clock()));
  }

  let looked = 0; // when the server was last asked what it has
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
      return Math.max(0, store.newPerDay - (store.days[dayOf(clock())]?.[1] || 0));
    },
    counts: (deck) => count(deck.doc.value || empty(), clock()),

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
          if (deck.doc.value.at !== deck.note.updated_at) await readCards(deck);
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
      await eachAtOnce(list, (deck) => readCards(deck).catch((e) => (error = e)));
      const read = list.filter((deck) => deck.asks);
      if (error && !read.length) throw error;
      return read.map((deck) => {
        const { c } = deck.doc.value;
        return { id: deck.id, asks: deck.asks, cards: new Map(deck.asks.filter((a) => c[a.id]).map((a) => [a.id, unpack(c[a.id])])) };
      });
    },

    /** Keep an answer (what session.answer() returned). */
    record({ item, before, after }) {
      keep(item, after, after);
      studied(1, before ? 0 : 1);
      onChange();
    },
    /** Take an answer back. */
    takeBack({ item, before, after }) {
      keep(item, before, after);
      studied(-1, before ? 0 : -1);
      onChange();
    },

    /** Save now what is still waiting to be saved. */
    flush: () => Promise.all(allDocs().map((d) => d.flush())),
  };

  /** Give a card the memory `card`, or none. `after` is what the answer made of it. */
  function keep({ deck: id, ask }, card, after) {
    const deck = decks.get(id);
    if (!deck) return; // (its note was deleted a moment ago)
    const { read } = deck;
    deck.doc.change((v) => {
      // (It may be made again to a newer value: another device can have asked the card since...)
      if (v.c[ask.id]?.[LAST] > after.last) return v;
      const c = { ...v.c };
      if (card) c[ask.id] = pack(card, ask.sum);
      else delete c[ask.id];
      // (...or read a newer note, whose cards may be others: then go through them once more.)
      return { ...v, c, at: v.at === read ? read : null };
    });
  }

  function studied(answers, started) {
    const day = dayOf(clock());
    days.change((v) => {
      const [a, n] = v[day] || [0, 0];
      const all = Object.entries({ ...v, [day]: [Math.max(0, a + answers), Math.max(0, n + started)] }).filter(([, [k]]) => k);
      return Object.fromEntries(all.sort(([x], [y]) => (x < y ? -1 : 1)).slice(-KEEP_DAYS));
    });
  }

  return store;
}
