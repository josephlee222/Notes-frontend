import { describe, expect, it } from 'vitest';
import { AGAIN, dayOf, dayStart, daysBetween, EASY, GOOD, HARD, LEARNING, outcomes, recall, RELEARNING, REVIEW } from './fsrs.js';

const noon = (day) => new Date(2026, 0, day, 12).getTime() / 1000;

// What ts-fsrs 5.4.2 (FSRS-6, default weights, no fuzz) makes of these answers:
// [answer, days since the last one, stability, difficulty, state, days until the next].
const RUNS = [
  [
    [3, 0, 2.3065, 2.1181, 1, 0],
    [3, 0, 2.3065, 2.1112, 2, 2],
    [3, 2, 10.971, 2.1043, 2, 11],
    [3, 8, 38.8961, 2.0975, 2, 39],
    [3, 30, 122.6404, 2.0906, 2, 123],
    [3, 120, 382.7416, 2.0837, 2, 383],
  ],
  [
    [1, 0, 0.212, 6.4133, 1, 0],
    [1, 0, 0.0834, 8.8063, 1, 0],
    [3, 0, 0.1031, 8.7927, 1, 0],
    [3, 0, 0.1258, 8.7792, 2, 1],
    [2, 1, 0.5186, 9.1748, 2, 1],
    [3, 3, 2.0553, 9.1608, 2, 2],
    [1, 9, 0.642, 9.7094, 3, 0],
    [3, 0, 0.6945, 9.6949, 2, 1],
    [3, 2, 1.6987, 9.6805, 2, 2],
    [4, 6, 6.1514, 9.5589, 2, 6],
  ],
  [
    [4, 0, 8.2956, 1, 2, 8],
    [4, 8, 65.6242, 1, 2, 66],
    [2, 40, 138.5334, 4.0106, 2, 139],
    [1, 60, 3.9595, 8.0166, 3, 0],
    [1, 0, 1.2841, 9.3333, 3, 0],
    [3, 0, 1.3272, 9.3192, 2, 1],
    [4, 1, 3.0698, 9.0769, 2, 4],
  ],
  [
    [2, 0, 1.2931, 5.1122, 1, 0],
    [3, 0, 1.3359, 5.1023, 1, 0],
    [4, 1, 7.4534, 3.4509, 2, 7],
    [3, 20, 47.8612, 3.4427, 2, 48],
    [3, 10, 76.0148, 3.4345, 2, 76],
    [1, 200, 3.9372, 7.8272, 3, 0],
    [2, 0, 3.9372, 8.5428, 3, 0],
    [3, 0, 3.9372, 8.5295, 2, 4],
    [3, 2, 6.4171, 8.5162, 2, 6],
  ],
];

describe('the schedule', () => {
  it('gives the numbers of the reference implementation', () => {
    for (const run of RUNS) {
      let card = null;
      let day = 1;
      for (const [grade, wait, s, d, state, days] of run) {
        day += wait;
        card = outcomes(card, noon(day))[grade - 1];
        expect([card.state, card.days]).toEqual([state, days]);
        expect(card.s).toBeCloseTo(s, 3);
        expect(card.d).toBeCloseTo(d, 3);
      }
    }
  });
  it('starts new cards with minutes, then days', () => {
    const now = noon(1);
    const [again, hard, good, easy] = outcomes(null, now);
    expect([again, hard, good].map((c) => [c.state, (c.due - now) / 60])).toEqual([[LEARNING, 1], [LEARNING, 6], [LEARNING, 10]]);
    expect(easy.state).toBe(REVIEW);
    const next = outcomes(good, now + 600)[GOOD - 1];
    expect(next.state).toBe(REVIEW);
    expect(next.due).toBe(dayStart(now, next.days));
  });
  it('asks a forgotten card again after minutes, and counts it', () => {
    let card = outcomes(null, noon(1))[EASY - 1];
    card = outcomes(card, noon(9))[AGAIN - 1];
    expect([card.state, card.due - noon(9), card.lapses, card.reps]).toEqual([RELEARNING, 600, 1, 2]);
    expect(outcomes(card, noon(9) + 600)[GOOD - 1].state).toBe(REVIEW);
  });
  it('never brings a better answer back sooner, whatever the seed', () => {
    for (let seed = 0; seed < 1; seed += 0.07) {
      let card = null;
      let day = 1;
      for (const g of [GOOD, GOOD, HARD, GOOD, EASY, AGAIN, GOOD, GOOD, GOOD]) {
        const all = outcomes(card, noon(day), seed);
        for (let i = 1; i < 4; i++) expect(all[i].due).toBeGreaterThanOrEqual(all[i - 1].due);
        card = all[g - 1];
        day += card.days;
      }
    }
  });
  it('moves the days a little by the seed, and the same way every time', () => {
    const card = { ...outcomes(null, noon(1))[EASY - 1], s: 100 };
    const days = [0, 0.3, 0.6, 0.99].map((seed) => outcomes(card, noon(101), seed)[GOOD - 1].days);
    expect(new Set(days).size).toBeGreaterThan(1);
    expect(outcomes(card, noon(101), 0.3)[GOOD - 1].days).toBe(days[1]);
    const plain = outcomes(card, noon(101))[GOOD - 1].days;
    expect(Math.max(...days.map((d) => Math.abs(d - plain) / plain))).toBeLessThan(0.1);
  });
  it('puts the chance of knowing a card at 90% after its stability', () => {
    expect(recall(12, 12)).toBeCloseTo(0.9, 6);
  });
});

describe('days', () => {
  const at = (...a) => new Date(...a).getTime() / 1000;
  it('end at 4 in the morning', () => {
    expect(dayOf(at(2026, 0, 2, 3, 59))).toBe('2026-01-01');
    expect(dayOf(at(2026, 0, 2, 4, 0))).toBe('2026-01-02');
    expect(daysBetween(at(2026, 0, 1, 23), at(2026, 0, 2, 2))).toBe(0);
    expect(daysBetween(at(2026, 0, 1, 23), at(2026, 0, 2, 8))).toBe(1);
  });
  it('are counted by the calendar, also when the clocks change', () => {
    for (let month = 0; month < 12; month++) expect(daysBetween(at(2026, month, 1, 12), at(2026, month + 1, 1, 12))).toBe(new Date(2026, month + 1, 0).getDate());
    expect(new Date(dayStart(at(2026, 2, 28, 12), 1) * 1000).getHours()).toBe(4);
  });
});

describe('another share to remember', () => {
  // ts-fsrs 5.4.2 with request_retention 0.8, 0.85, 0.95 and 0.97, for a card of this stability.
  it('gives the days of the reference implementation', () => {
    const card = { state: REVIEW, step: 0, due: 0, last: noon(1), s: 10, d: 5, reps: 3, lapses: 0 };
    const days = (keep) => outcomes(card, noon(11), undefined, keep).slice(1).map((c) => c.days);
    expect({ 80: days(0.8), 85: days(0.85), 95: days(0.95), 97: days(0.97) }).toEqual({ 80: [77, 106, 170], 85: [44, 61, 98], 95: [9, 13, 21], 97: [5, 7, 11] });
  });
});
