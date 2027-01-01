import { expect, test } from 'vitest';
import { labelOf, movesOf, partsAt, viewOf } from './measure.js';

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
test('the label of a tab is that tab, also when another one shows', () => {
  const it = boxes([['tabs', 0, 0, 300, 200, [['second', 0, 60, 300, 140, [['text', 0, 60, 300, 20]]]]]]);
  it.all.get('tabs').labels = [{ name: 'first', rect: { x: 0, y: 0, w: 150, h: 44 } }, { name: 'second', rect: { x: 150, y: 0, w: 150, h: 44 } }, { name: 'third', rect: { x: 300, y: 0, w: 0, h: 44 } }];
  expect(partsAt(it, { x: 20, y: 20 })).toEqual(['first', 'tabs']);
  expect(partsAt(it, { x: 200, y: 20 })).toEqual(['second', 'tabs']);
  expect(partsAt(it, { x: 300, y: 20 })).toEqual(['second', 'tabs']);
  expect(partsAt(it, { x: 20, y: 70 })).toEqual(['text', 'second', 'tabs']);
  it.all.get('second').inside = 'tabs';
  expect([viewOf(it, 'second'), viewOf(it, 'text'), viewOf(it, 'first')]).toEqual([{ x: 0, y: 0, w: 300, h: 200 }, { x: 0, y: 60, w: 300, h: 20 }, undefined]);
  expect([labelOf(it, 'first').x, labelOf(it, 'second').x, labelOf(it, 'text')]).toEqual([0, 150, undefined]);
});
test('what moved, and not what only went along', () => {
  const before = boxes([['a', 0, 0, 100, 20], ['card', 0, 30, 100, 50, [['b', 10, 40, 50, 20]]]]);
  const after = boxes([['card', 0, 0, 100, 50, [['b', 10, 10, 50, 20]]], ['a', 0, 60, 100, 20], ['new', 0, 90, 100, 20]]);
  expect(movesOf(before, after)).toEqual([{ name: 'card', x: 0, y: 30 }, { name: 'a', x: 0, y: -60 }, { name: 'new' }]);
});
