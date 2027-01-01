import { expect, test } from 'vitest';
import { movesOf, partsAt } from './measure.js';

const boxes = (kids) => {
  const all = new Map();
  const go = (list) => list.map(([name, x, y, w, h, inner]) => {
    const box = { name, rect: { x, y, w, h }, ...(inner && { inner: {}, kids: go(inner) }) };
    all.set(name, box);
    return box;
  });
  return { root: { name: null, kids: go(kids) }, all };
};

test('what is at a point, the innermost first', () => {
  const it = boxes([['line', 0, 10, 300, 1], ['card', 0, 30, 300, 100, [['row', 10, 40, 280, 40, [['add', 10, 40, 80, 40]]]]]]);
  expect(partsAt(it, { x: 20, y: 50 })).toEqual(['add', 'row', 'card']);
  expect(partsAt(it, { x: 200, y: 50 })).toEqual(['row', 'card']);
  expect(partsAt(it, { x: 200, y: 15 })).toEqual(['line']);
  expect(partsAt(it, { x: 200, y: 200 })).toEqual([]);
});
test('what moved, and not what only went along', () => {
  const before = boxes([['a', 0, 0, 100, 20], ['card', 0, 30, 100, 50, [['b', 10, 40, 50, 20]]]]);
  const after = boxes([['card', 0, 0, 100, 50, [['b', 10, 10, 50, 20]]], ['a', 0, 60, 100, 20], ['new', 0, 90, 100, 20]]);
  expect(movesOf(before, after)).toEqual([{ name: 'card', x: 0, y: 30 }, { name: 'a', x: 0, y: -60 }, { name: 'new' }]);
});
