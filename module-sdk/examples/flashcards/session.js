// One sitting: which card comes next, and what an answer does to the rest. It knows nothing of the page or of saving;
// study.js draws it, decks.js keeps the results. Pure, so session.test.js can play whole sittings.
//
// An item is one thing to ask: { deck, ask, card } where `ask` comes from cards.js and `card` is its memory from
// fsrs.js, or null while it is new.
import { hash } from './cards.js';
import { AGAIN, dayOf, outcomes, REVIEW } from './fsrs.js';

// With nothing else left, cards due within the next minutes come early instead of keeping people waiting.
const AHEAD = 20 * 60;
// The two sides of a card asked both ways stay this many cards apart when there are others to ask.
const APART = 5;
const UNDO = 100;

/** A number from 0 to 1 that is always the same for a text. */
export const chance = (text) => (parseInt(hash(text), 36) % 100003) / 100003;
/** The seed for a card's next interval, so what the buttons say is what happens. */
export const seedOf = (id, card) => chance(`${id} ${card?.reps || 0}`);

/** Take turns: [[1, 2, 3], [4]] -> [1, 4, 2, 3]. */
function takeTurns(lists) {
  const out = [];
  for (let i = 0; lists.some((l) => i < l.length); i++) for (const l of lists) if (i < l.length) out.push(l[i]);
  return out;
}

/** b spread evenly through a. */
function mix(a, b) {
  const out = [];
  let taken = 0;
  a.forEach((x, i) => {
    out.push(x);
    const want = Math.floor(((i + 1) * b.length) / a.length);
    while (taken < want) out.push(b[taken++]);
  });
  return [...out, ...b.slice(taken)];
}

/**
 * What to ask now, from decks [{ id, asks, cards: Map(ask id -> card), fresh?, mixed? }]; a deck's own `fresh` is how
 * many of the new cards may be its, and `mixed` starts them in any order instead of the note's.
 *   fresh     how many new cards may start today
 *   practice  every card, in any order, without changing when they come back
 */
export function gather(decks, { now, fresh = Infinity, practice = false }) {
  const day = dayOf(now);
  const order = (i) => chance(`${i.deck}${i.ask.id}${practice ? now : day}`);
  const all = decks.map((d) => d.asks.map((ask) => ({ deck: d.id, ask, card: d.cards.get(ask.id) || null })));
  const shuffle = (items) => items.map((i) => [order(i), i]).sort((a, b) => a[0] - b[0]).map(([, i]) => i);
  if (practice) return { main: shuffle(all.flat()), waiting: [] };
  const seen = all.flat().filter((i) => i.card);
  const due = shuffle(seen.filter((i) => i.card.state === REVIEW && i.card.due <= now));
  const waiting = seen.filter((i) => i.card.state !== REVIEW);
  const unseen = decks.map((d, i) => {
    const items = all[i].filter((x) => !x.card);
    // (The same order every day, so nobody waits for a card that is always last.)
    if (d.mixed) items.sort((a, b) => chance(`${a.deck}${a.ask.id}`) - chance(`${b.deck}${b.ask.id}`));
    return items.slice(0, d.fresh ?? Infinity);
  });
  const starts = takeTurns(unseen).slice(0, Math.max(0, fresh));
  return { main: mix(due, starts), waiting };
}

/** Start a sitting. `keep`: how likely a card should be known when it comes back (fsrs.js). See the methods for what a
 *  page needs. */
export function createSession({ main, waiting, practice = false, keep }) {
  let state = { main, waiting, current: null, recent: [], answers: 0, missed: new Set() };
  let total = main.length + waiting.length;
  let past = []; // { state, result }: what was so before each answer, and what answer() gave
  const name = (i) => `${i.deck} ${i.ask.id}`;
  const sides = (i) => `${i.deck} ${i.ask.pair}`;

  const session = {
    practice,
    get total() {
      return total;
    },
    get current() {
      return state.current;
    },
    /** Cards not finished with, the current one included. */
    get left() {
      return state.main.length + state.waiting.length + (state.current ? 1 : 0);
    },
    /** { answers, cards, right }: answers given, cards finished with, and how many of those were known the first time. */
    get summary() {
      const open = new Set([...state.main, ...state.waiting, state.current].filter(Boolean).map(name));
      const missed = [...state.missed].filter((n) => !open.has(n)).length;
      return { answers: state.answers, cards: total - open.size, right: total - open.size - missed };
    },
    get canUndo() {
      return past.length > 0;
    },

    /** Move on to the next card and return it, or null when there is nothing left to ask. */
    next(now) {
      const { recent } = state;
      let rest = state.main;
      let later = [...state.waiting].sort((a, b) => a.card.due - b.card.due);
      let current = null;
      if (later[0]?.card.due <= now) [current, ...later] = later;
      else if (rest.length) {
        const at = Math.max(0, rest.findIndex((i) => !recent.includes(sides(i))));
        current = rest[at];
        rest = rest.filter((_, i) => i !== at);
      } else if (later[0]?.card.due <= now + AHEAD) [current, ...later] = later;
      state = { ...state, main: rest, waiting: later, current, recent: current ? [...recent, sides(current)].slice(-APART) : recent };
      return current;
    },

    /** What each answer would do to the current card (fsrs.js outcomes()); null in practice. */
    outcomes(now) {
      const { ask, card } = state.current;
      return practice ? null : outcomes(card, now, seedOf(ask.id, card), keep);
    },

    /** Answer the current card: 1 (again) to 4 (easy), after `seconds`. Returns { item, before, after, seconds }: the
     *  card's memory then and now. Call next() for the card after it. */
    answer(grade, now, seconds = 0) {
      const item = state.current;
      const result = { item, before: null, after: null, seconds };
      past.push({ state, result });
      if (past.length > UNDO) past.shift();
      const missed = grade === AGAIN ? new Set(state.missed).add(name(item)) : state.missed;
      state = { ...state, current: null, answers: state.answers + 1, missed };
      if (practice) {
        // A card that wasn't known comes back a few cards later.
        if (grade === AGAIN) state.main = [...state.main.slice(0, 6), item, ...state.main.slice(6)];
        return result;
      }
      const after = outcomes(item.card, now, seedOf(item.ask.id, item.card), keep)[grade - 1];
      if (after.state !== REVIEW) state.waiting = [...state.waiting, { ...item, card: after }];
      return Object.assign(result, { before: item.card, after });
    },

    /** The cards that are asked changed: fn(item) gives an item's new `ask`, null to leave it out from now on, or the
     *  same one. When the current card goes, `current` is null: call next(). */
    change(fn) {
      const known = new Map();
      const swap = (item) => {
        if (!item) return null;
        if (!known.has(name(item))) known.set(name(item), fn(item));
        const ask = known.get(name(item));
        return !ask ? null : ask === item.ask ? item : { ...item, ask };
      };
      const all = (s) => ({ ...s, main: s.main.map(swap).filter(Boolean), waiting: s.waiting.map(swap).filter(Boolean), current: swap(s.current) });
      const open = [...state.main, ...state.waiting, state.current].filter(Boolean);
      const before = new Set(open.map(name));
      // (An answer to a card that is gone can't be taken back.)
      past = past.map((p) => ({ state: all(p.state), result: { ...p.result, item: swap(p.result.item) } })).filter((p) => p.result.item);
      const missed = new Set(open.filter((i) => state.missed.has(name(i)) && swap(i)).map((i) => name(swap(i))));
      const rest = [...state.missed].filter((n) => !before.has(n));
      state = { ...all(state), missed: new Set([...rest, ...missed]) };
      total -= before.size - new Set([...state.main, ...state.waiting, state.current].filter(Boolean).map(name)).size;
    },

    /** Leave some cards out from now on: those `test` is true for. When the current card goes, `current` is null: call
     *  next(). Gives a function that puts them back, the current one as the current one again. */
    leave(test) {
      const was = state.current;
      const gone = [was, ...state.main, ...state.waiting].filter((i) => i && test(i));
      const missed = gone.map(name).filter((n) => state.missed.has(n));
      session.change((i) => (test(i) ? null : i.ask));
      return () => {
        const here = new Set([...state.main, ...state.waiting, state.current].filter(Boolean).map(name));
        const back = gone.filter((i) => !here.has(name(i)));
        const first = back.includes(was) ? was : state.current;
        const rest = [state.current, ...back].filter((i) => i && i !== first);
        const later = (i) => i.card && i.card.state !== REVIEW;
        state = { ...state, current: first, main: [...rest.filter((i) => !later(i)), ...state.main], waiting: [...rest.filter(later), ...state.waiting], missed: new Set([...state.missed, ...missed]) };
        total += back.length;
      };
    },

    /** Take the last answer back; its card is the current one again. Returns what answer() did. */
    undo() {
      const last = past.pop();
      if (!last) return null;
      state = last.state;
      return last.result;
    },
  };
  return session;
}
