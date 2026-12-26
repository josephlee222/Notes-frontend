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
 * What to ask now, from decks [{ id, asks, cards: Map(ask id -> card) }].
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
  const starts = takeTurns(all.map((items) => items.filter((i) => !i.card))).slice(0, Math.max(0, fresh));
  return { main: mix(due, starts), waiting };
}

/** Start a sitting. See the methods for what a page needs. */
export function createSession({ main, waiting, practice = false }) {
  let state = { main, waiting, current: null, from: null, recent: [], answers: 0, missed: new Set() };
  const total = main.length + waiting.length;
  const past = [];
  const name = (i) => `${i.deck} ${i.ask.id}`;
  const sides = (i) => `${i.deck} ${i.ask.pair}`;

  const session = {
    practice,
    total,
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
      return practice ? null : outcomes(card, now, seedOf(ask.id, card));
    },

    /** Answer the current card: 1 (again) to 4 (easy). Returns { item, before, after }: the card's memory then and now.
     *  Call next() for the card after it. */
    answer(grade, now) {
      const item = state.current;
      past.push(state);
      if (past.length > UNDO) past.shift();
      const missed = grade === AGAIN ? new Set(state.missed).add(name(item)) : state.missed;
      state = { ...state, current: null, answers: state.answers + 1, missed };
      if (practice) {
        // A card that wasn't known comes back a few cards later.
        if (grade === AGAIN) state.main = [...state.main.slice(0, 6), item, ...state.main.slice(6)];
        return { item, before: null, after: null };
      }
      const after = outcomes(item.card, now, seedOf(item.ask.id, item.card))[grade - 1];
      if (after.state !== REVIEW) state.waiting = [...state.waiting, { ...item, card: after }];
      return { item, before: item.card, after };
    },

    /** Take the last answer back; its card is the current one again. Returns the item, as it was. */
    undo() {
      if (!past.length) return null;
      state = past.pop();
      return state.current;
    },
  };
  return session;
}
