import { describe, expect, it } from 'vitest';
import { asks } from './cards.js';
import { AGAIN, dayStart, EASY, GOOD, outcomes, REVIEW } from './fsrs.js';
import { createSession, gather } from './session.js';

const NOON = new Date(2026, 0, 10, 12).getTime() / 1000;
const DAY = 86400;
const deck = (id, words, { both = false, cards = {} } = {}) => {
  const list = asks(words.map((w) => ({ front: w, back: `${w}!`, both })));
  return { id, asks: list, cards: new Map(list.filter((a) => cards[a.question]).map((a) => [a.id, cards[a.question]])) };
};
/** A card learnt some days ago that is due now. */
const due = (ago = 3) => ({ ...outcomes(null, NOON - ago * DAY)[EASY - 1], due: dayStart(NOON) });
const words = (n, prefix = 'w') => Array.from({ length: n }, (_, i) => `${prefix}${i}`);

/** Play a whole sitting; answers(item, times this card was asked) -> grade. Returns the questions in order. */
function play(session, answers = () => GOOD, step = 5) {
  let now = NOON;
  const asked = [];
  while (session.next(now)) {
    const { question } = session.current.ask;
    asked.push(question);
    session.answer(answers(session.current, asked.filter((q) => q === question).length), now);
    now += step;
    if (asked.length > 500) throw new Error('never ends');
  }
  return asked;
}

describe('what a sitting asks', () => {
  it('takes what is due and today’s share of new cards', () => {
    const d = deck('d', words(10), { cards: { w0: due(), w1: due(), w2: { ...due(), due: NOON + DAY } } });
    const { main, waiting } = gather([d], { now: NOON, fresh: 3 });
    expect(main.map((i) => i.ask.question).sort()).toEqual(['w0', 'w1', 'w3', 'w4', 'w5']);
    expect(waiting).toEqual([]);
    expect(gather([d], { now: NOON, fresh: 0 }).main).toHaveLength(2);
  });
  it('shares the new cards between decks', () => {
    const { main } = gather([deck('a', words(10, 'a')), deck('b', words(10, 'b')), deck('c', ['c0'])], { now: NOON, fresh: 7 });
    expect(main.map((i) => i.ask.question)).toEqual(['a0', 'b0', 'c0', 'a1', 'b1', 'a2', 'b2']);
  });
  it('spreads new cards between the ones due', () => {
    const cards = Object.fromEntries(words(6).map((w) => [w, due()]));
    const { main } = gather([deck('d', [...words(6), 'x', 'y', 'z'], { cards })], { now: NOON });
    expect(main.map((i) => (i.card ? '.' : 'N')).join('')).toBe('..N..N..N');
  });
});

describe('a sitting', () => {
  it('asks a new card twice, then is over', () => {
    const s = createSession(gather([deck('d', ['a', 'b'])], { now: NOON }));
    expect(play(s)).toEqual(['a', 'b', 'a', 'b']);
    expect(s.summary).toEqual({ answers: 4, cards: 2, right: 2 });
    expect(s.left).toBe(0);
  });
  it('brings back what was forgotten, once its minutes are over', () => {
    const cards = Object.fromEntries(words(12).map((w) => [w, due()]));
    const s = createSession(gather([deck('d', words(12), { cards })], { now: NOON }));
    const first = s.next(NOON).ask.question;
    const asked = [first, ...((s.answer(AGAIN, NOON), s.next(NOON + 1)) ? play(s, () => GOOD, 1) : [])];
    expect(s.summary).toMatchObject({ cards: 12, right: 11 });
    expect(asked).toContain(first);
    // (All others first: it is due in 10 minutes, and comes early only because nothing else is left.)
    expect(asked.lastIndexOf(first)).toBe(asked.length - 1);
  });
  it('keeps the two sides of a card apart', () => {
    const cards = Object.fromEntries(words(12).flatMap((w) => [[w, due()], [`${w}!`, due()]]));
    const s = createSession(gather([deck('d', words(12), { both: true, cards })], { now: NOON }));
    const asked = play(s).map((q) => q.replace('!', ''));
    expect(asked).toHaveLength(24);
    for (let i = 1; i < 18; i++) expect(asked.slice(Math.max(0, i - 5), i)).not.toContain(asked[i]);
  });
  it('does what its buttons say', () => {
    const s = createSession(gather([deck('d', ['a'], { cards: { a: due(30) } })], { now: NOON }));
    s.next(NOON);
    const said = s.outcomes(NOON);
    const { before, after } = s.answer(GOOD, NOON);
    expect(after).toEqual(said[GOOD - 1]);
    expect(before.state).toBe(REVIEW);
  });
  it('takes answers back, one after another', () => {
    const s = createSession(gather([deck('d', words(3))], { now: NOON }));
    s.next(NOON);
    s.answer(AGAIN, NOON);
    s.next(NOON + 1);
    s.answer(GOOD, NOON + 1);
    s.next(NOON + 2);
    expect(s.undo().item.ask.question).toBe('w1');
    expect(s.undo().item.ask.question).toBe('w0');
    expect(s.current.card).toBe(null);
    expect([s.canUndo, s.left, s.undo()]).toEqual([false, 3, null]);
    expect(play(createSession(gather([deck('d', words(3))], { now: NOON })))).toHaveLength(6);
  });
  it('picks up cards left while they were being learnt', () => {
    const learning = outcomes(null, NOON - DAY)[GOOD - 1];
    const s = createSession(gather([deck('d', ['a', 'b'], { cards: { a: learning } })], { now: NOON, fresh: 0 }));
    expect(s.next(NOON).ask.question).toBe('a');
    s.answer(GOOD, NOON);
    expect(s.next(NOON)).toBe(null);
  });
  it('has nothing to ask from an empty deck', () => {
    const s = createSession(gather([deck('d', [])], { now: NOON }));
    expect([s.next(NOON), s.total, s.left]).toEqual([null, 0, 0]);
  });
});

describe('practice', () => {
  it('asks every card and changes nothing', () => {
    const later = { ...due(), due: NOON + 9 * DAY };
    const s = createSession({ ...gather([deck('d', words(8), { cards: { w0: later } })], { now: NOON, practice: true }), practice: true });
    s.next(NOON);
    expect(s.outcomes(NOON)).toBe(null);
    expect(s.answer(GOOD, NOON)).toMatchObject({ before: null, after: null });
    expect(play(s)).toHaveLength(7);
  });
  it('repeats what was not known', () => {
    const s = createSession({ ...gather([deck('d', words(8))], { now: NOON, practice: true }), practice: true });
    const asked = play(s, (item, times) => (item.ask.question === 'w3' && times < 3 ? AGAIN : GOOD));
    expect(asked.filter((q) => q === 'w3')).toHaveLength(3);
    expect(asked).toHaveLength(10);
    expect(s.summary).toEqual({ answers: 10, cards: 8, right: 7 });
  });
});

describe('a deck’s own ways', () => {
  it('limit its new cards, and may mix them', () => {
    const [a, b] = [{ ...deck('a', words(10, 'a')), fresh: 2 }, deck('b', words(10, 'b'))];
    expect(gather([a, b], { now: NOON, fresh: 7 }).main.map((i) => i.ask.question)).toEqual(['a0', 'b0', 'a1', 'b1', 'b2', 'b3', 'b4']);
    expect(gather([{ ...a, fresh: 0 }], { now: NOON }).main).toEqual([]);
    const mixed = (now) => gather([{ ...b, mixed: true }], { now, fresh: 10 }).main.map((i) => i.ask.question);
    expect(mixed(NOON)).not.toEqual(words(10, 'b'));
    expect(mixed(NOON).slice().sort()).toEqual(words(10, 'b'));
    expect(mixed(NOON)).toEqual(mixed(NOON + 3 * DAY));
  });
  it('keep to the share to remember', () => {
    const days = (keep) => {
      const s = createSession({ ...gather([deck('d', ['a'], { cards: { a: due(20) } })], { now: NOON }), keep });
      s.next(NOON);
      return s.outcomes(NOON)[GOOD - 1].days;
    };
    expect(days(0.95)).toBeLessThan(days(0.9));
    expect(days(0.9)).toBeLessThan(days(0.8));
    expect(days(undefined)).toBe(days(0.9));
  });
});

describe('cards that change during a sitting', () => {
  const start = () => {
    const s = createSession(gather([deck('d', ['a', 'b', 'c'])], { now: NOON }));
    s.next(NOON);
    return s;
  };
  it('are left out from then on', () => {
    const s = start();
    s.answer(GOOD, NOON); // a waits for its second time
    s.next(NOON + 1);
    s.change((i) => (['a', 'b'].includes(i.ask.question) ? null : i.ask));
    expect([s.current, s.total, s.left, s.canUndo]).toEqual([null, 1, 1, false]);
    expect(play(s)).toEqual(['c', 'c']);
    expect(s.summary).toMatchObject({ cards: 1, right: 1 });
  });
  it('are asked in their new words, with what was learnt', () => {
    const s = start();
    s.answer(AGAIN, NOON);
    s.next(NOON + 1);
    const [now] = asks([{ front: 'A', back: 'a!' }]);
    s.change((i) => (i.ask.question === 'a' ? now : i.ask));
    expect([s.current.ask.question, s.total]).toEqual(['b', 3]);
    expect(play(s, () => GOOD, 90)).toContain('A');
    expect(s.summary).toMatchObject({ cards: 3, right: 2 });
  });
  it('can be put back, the current one where it was', () => {
    const s = start();
    s.answer(AGAIN, NOON);
    s.next(NOON + 1);
    const back = s.leave((i) => i.ask.question !== 'c');
    expect([s.current, s.total, s.left]).toEqual([null, 1, 1]);
    s.next(NOON + 2);
    back();
    expect([s.current.ask.question, s.total, s.left]).toEqual(['b', 3, 3]);
    s.answer(GOOD, NOON + 2);
    expect(new Set(play(s, () => GOOD, 90))).toEqual(new Set(['a', 'b', 'c']));
    expect(s.summary).toMatchObject({ cards: 3, right: 2 });
  });
  it('can still be taken back when they are there', () => {
    const s = start();
    s.answer(GOOD, NOON);
    s.next(NOON + 1);
    s.change((i) => (i.ask.question === 'c' ? null : i.ask));
    expect(s.undo().item.ask.question).toBe('a');
    expect([s.total, s.left]).toEqual([2, 2]);
    s.answer(EASY, NOON + 2);
    const [now] = asks([{ front: 'A', back: 'a!' }]);
    s.change((i) => (i.ask.question === 'a' ? now : i.ask));
    expect(s.undo().item.ask).toBe(now);
  });
});
