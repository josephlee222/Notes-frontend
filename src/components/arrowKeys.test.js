import { afterEach, expect, test, vi } from 'vitest';
import { arrowKeys } from './arrowKeys';

afterEach(() => vi.unstubAllGlobals());

// Where the keys lead, one after another, in a group of ten of which the third has the focus.
function walk(columns, keys) {
  const doc = {};
  const all = Array.from({ length: 10 }, (_, i) => ({ i, focus() { doc.activeElement = this; } }));
  doc.activeElement = all[2];
  vi.stubGlobal('document', doc);
  const handle = arrowKeys(columns);
  return keys.map((key) => {
    let taken = false;
    handle({ key, currentTarget: { querySelectorAll: () => all }, preventDefault: () => (taken = true) });
    return taken ? doc.activeElement.i : null;
  });
}

test('from one to the next, and round at the ends', () => {
  expect(walk(1, ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowUp'])).toEqual([3, 4, 3, 2, 1, 0, 9]);
  expect(walk(1, ['Enter', 'Tab', 'a'])).toEqual([null, null, null]);
});

test('in rows, up and down stay in the column', () => {
  expect(walk(5, ['ArrowDown', 'ArrowDown', 'ArrowUp', 'ArrowRight', 'ArrowUp'])).toEqual([7, 2, 7, 8, 3]);
});
