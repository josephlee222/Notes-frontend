import { addDays } from 'notes-kit';
import { describe, expect, it } from 'vitest';
import { brightest, tally, weekdays } from './figures.js';

const run = (from, moods) => moods.map((mood, i) => ({ day: addDays(from, i), mood, words: '' })).filter((d) => d.mood);

describe('figures', () => {
  it('count the days of each mood', () => {
    expect([...tally(run('2026-12-01', [5, 5, 3, 0, 1]))]).toEqual([[1, 1], [2, 0], [3, 1], [4, 0], [5, 2]]);
  });
  it('know what each weekday is like', () => {
    const week = weekdays(run('2026-12-07', [1, 2, 3, 4, 5, 0, 0, 3])); // from a Monday on
    expect(week.map((w) => w.mean)).toEqual([2, 2, 3, 4, 5, null, null]);
    expect(week[0].days).toBe(2);
  });
  it('name the best weekday only when there is one', () => {
    const three = (moods) => run('2026-12-07', [...moods, ...moods, ...moods]);
    expect(brightest(weekdays(three([3, 3, 3, 3, 5, 4, 3])))).toBe(4);
    expect(brightest(weekdays(three([3, 3, 3, 3, 5, 5, 3])))).toBe(null); // two alike
    expect(brightest(weekdays(run('2026-12-07', [3, 3, 3, 3, 5, 4, 3])))).toBe(null); // too few
    expect(brightest(weekdays([]))).toBe(null);
  });
});
