import { describe, expect, it } from 'vitest';
import { figures, shades } from './figures.js';

const at = (d, h = 12) => new Date(2026, 0, d, h).getTime() / 1000; // (10 January 2026 is a Saturday)

describe('the figures of the statistics', () => {
  it('count today, the row, the best row and what was remembered', () => {
    const days = { '2025-12-20': [9, 9, 0, 0, 60], '2025-12-31': [1, 0, 0, 0, 5], '2026-01-01': [2, 0, 1, 2, 5], '2026-01-02': [2, 0, 1, 1, 5], '2026-01-09': [5, 1, 2, 3, 40], '2026-01-10': [4, 2, 2, 2, 90] };
    const f = figures(days, at(10), 2);
    expect(f).toMatchObject({ answers: 4, seconds: 90, row: 2, best: 3, asked: 8 });
    expect(f.remembered).toBeCloseTo(6 / 8);
  });
  it('have a square for each day from a Monday on, none for days to come', () => {
    const f = figures({ '2026-01-09': [5, 1, 2, 3, 40] }, at(10), 2);
    expect(f.grid).toHaveLength(14);
    expect(new Date(f.grid[0].at * 1000).getDay()).toBe(1);
    expect(f.grid[11]).toMatchObject({ answers: 5, fresh: 1, seconds: 40 });
    expect(f.grid[12]).toMatchObject({ answers: 0 });
    expect(f.grid[13]).toBe(null);
  });
  it('read days saved by version 1, and none at all', () => {
    expect(figures({ '2026-01-10': [4, 2] }, at(10))).toMatchObject({ answers: 4, seconds: 0, remembered: null, best: 1 });
    expect(figures({}, at(10, 2))).toMatchObject({ answers: 0, row: 0, best: 0, remembered: null });
  });
});

describe('the shades of the days', () => {
  const grid = (list) => list.map((answers) => ({ answers }));
  it('go by the other days', () => {
    const shade = shades(grid([1, 2, 3, 4, 5, 6, 7, 8, 500]));
    expect([0, 1, 3, 5, 8, 500].map(shade)).toEqual([0, 1, 1, 2, 4, 4]);
  });
  it('are there from the first day on', () => {
    expect(shades(grid([3]))(3)).toBeGreaterThan(1);
    expect(shades([null, { answers: 0 }])(0)).toBe(0);
  });
});
