import { describe, expect, it, vi } from 'vitest';
import { columnsFor, placeInColumns } from './masonryLayout';

vi.mock('../hooks', () => ({ NotesPausedContext: null })); // (it reads the device's notes)

describe('columnsFor', () => {
  it('gives phones two columns and wide windows up to six', () => {
    const widths = { 320: 2, 412: 2, 520: 2, 664: 3, 754: 3, 1060: 4, 1200: 4, 1360: 5, 1840: 6, 3000: 6 };
    for (const [width, columns] of Object.entries(widths)) expect(columnsFor(Number(width)), width).toBe(columns);
  });
  it('never has fewer on a wider area', () => {
    let last = 0;
    for (let w = 300; w < 2600; w++) {
      expect(columnsFor(w)).toBeGreaterThanOrEqual(last);
      last = columnsFor(w);
    }
  });
});

describe('placeInColumns', () => {
  it('reads in rows, and items added at the end move none before them', () => {
    const items = Array.from({ length: 40 }, (_, id) => ({ id, h: 60 + ((id * 37) % 200) }));
    const place = (n) => placeInColumns(items.slice(0, n), 4, (x) => x.h).map((c) => c.map((x) => x.index));
    expect(place(4)).toEqual([[0], [1], [2], [3]]);
    place(25).forEach((column, i) => expect(place(40)[i].slice(0, column.length)).toEqual(column));
  });
});
