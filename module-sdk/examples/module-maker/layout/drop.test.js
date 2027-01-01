import { describe, expect, test } from 'vitest';
import { dropAt, dropInRows, linesOf } from './drop.js';

const box = (name, x, y, w, h, more = {}) => ({ name, rect: { x, y, w, h }, ...more });
const inner = (x, y, w, h) => ({ x, y, w, h });
// A heading, a card with a text and a row of two buttons, and an empty card.
const row = box('row', 32, 150, 300, 40, { inner: inner(32, 150, 300, 40), flow: 'across', kids: [box('add', 32, 150, 120, 40), box('undo', 164, 150, 40, 40)] });
const card = box('card', 16, 80, 332, 126, { inner: inner(32, 96, 300, 94), flow: 'down', kids: [box('text', 32, 96, 300, 24), row] });
const empty = box('empty', 16, 222, 332, 80, { inner: inner(32, 238, 300, 48), flow: 'down', kids: [] });
const root = box(null, 0, 0, 364, 600, { inner: inner(16, 16, 332, 568), flow: 'down', kids: [box('heading', 16, 16, 332, 40), card, empty] });
const at = (x, y, moving) => {
  const { inside, at: place, same } = dropAt(root, { x, y }, moving);
  return [inside, place, same];
};

describe('on the canvas', () => {
  test('between the parts of the screen, by their middle', () => {
    expect(at(100, 20)).toEqual([null, 0, false]);
    expect(at(100, 50)).toEqual([null, 1, false]);
    expect(at(100, 70)).toEqual([null, 1, false]);
    expect(at(100, 500)).toEqual([null, 3, false]);
    expect(dropAt(root, { x: 100, y: 70 }).line).toEqual({ x: 16, y: 68, w: 332, h: 0 });
  });
  test('near the end of a card it is beside it, else in it', () => {
    expect(at(100, 84)).toEqual([null, 1, false]);
    expect(at(100, 203)).toEqual([null, 2, false]);
    expect(at(100, 98)).toEqual(['card', 0, false]);
    expect(at(100, 130)).toEqual(['card', 1, false]);
  });
  test('beside each other in a row', () => {
    expect(at(45, 170)).toEqual(['row', 0, false]);
    expect(at(140, 170)).toEqual(['row', 1, false]);
    expect(at(300, 170)).toEqual(['row', 2, false]);
    const { line } = dropAt(root, { x: 140, y: 170 });
    expect(line).toEqual({ x: 158, y: 150, w: 0, h: 40 });
  });
  test('an empty one takes it', () => {
    expect(dropAt(root, { x: 100, y: 260 })).toMatchObject({ inside: 'empty', at: 0, line: null, into: empty.rect });
    expect(dropAt({ ...root, kids: [] }, { x: 1, y: 1 })).toMatchObject({ inside: null, at: 0, into: root.inner });
  });
  test('not into itself, and it says when nothing moves', () => {
    expect(at(100, 130, 'card')).toEqual([null, 1, true]);
    expect(at(100, 190, 'card')).toEqual([null, 2, true]);
    expect(at(100, 50, 'heading')).toEqual([null, 1, true]);
    expect(at(140, 170, 'add')).toEqual(['row', 1, true]);
    expect(at(300, 170, 'add')).toEqual(['row', 2, false]);
  });
  test('on more than one line', () => {
    const kids = [box('a', 0, 0, 90, 40), box('b', 100, 0, 90, 40), box('c', 0, 50, 90, 40), box('d', 100, 60, 90, 20)];
    expect(linesOf(kids).map((l) => l.kids.map((k) => kids[k.index].name).join(''))).toEqual(['ab', 'cd']);
    const grid = box(null, 0, 0, 190, 90, { inner: inner(0, 0, 190, 90), flow: 'across', kids });
    expect(dropAt(grid, { x: 20, y: 70 })).toMatchObject({ inside: null, at: 2 });
    expect(dropAt(grid, { x: 180, y: 20 })).toMatchObject({ at: 2, line: { x: 196, y: 0, w: 0, h: 40 } });
    expect(dropAt(grid, { x: 180, y: 70 })).toMatchObject({ at: 4 });
  });
});

describe('over tabs', () => {
  // A text, and below it tabs: three labels beside each other, the third half out of sight, and the page of the second with two texts. A fourth is out of sight.
  const label = (name, x, w) => ({ name, rect: { x, y: 60, w, h: 44 } });
  const page = { ...box('second', 16, 120, 300, 100, { inner: inner(16, 120, 300, 100), flow: 'down', kids: [box('a', 16, 120, 300, 24), box('b', 16, 160, 300, 60)] }), type: 'tab' };
  const tabs = { ...box('tabs', 16, 60, 300, 160, { inner: inner(16, 104, 300, 116), flow: 'down', kids: [page] }), type: 'tabs', labels: [label('first', 16, 120), label('second', 136, 120), label('third', 256, 60), label('last', 316, 0)] };
  const all = box(null, 0, 0, 332, 600, { inner: inner(16, 16, 300, 568), flow: 'down', kids: [box('words', 16, 16, 300, 28), tabs] });
  const over = (x, y, moving, type = 'text') => {
    const { inside, at: place, same, pane } = dropAt(all, { x, y }, moving, type);
    return [inside, place, same, pane];
  };
  test('into the page that shows, wherever it is below the labels', () => {
    expect(over(100, 125)).toEqual(['second', 0, false, undefined]);
    expect(over(100, 110)).toEqual(['second', 0, false, undefined]);
    expect(over(100, 205)).toEqual(['second', 2, false, undefined]);
    expect(over(100, 150, 'b')).toEqual(['second', 1, true, undefined]);
  });
  test('beside all of them near their upper and lower end', () => {
    expect(over(100, 64)).toEqual([null, 1, false, undefined]);
    expect(over(100, 216)).toEqual([null, 2, false, undefined]);
  });
  test('on a label to the end of that page', () => {
    expect(over(40, 80)).toEqual(['first', undefined, false, 'first']);
    expect(dropAt(all, { x: 300, y: 80 }, null, 'text')).toMatchObject({ inside: 'third', line: null, into: { x: 256, w: 60 } });
    expect(over(150, 80, 'a')).toEqual(['second', undefined, false, 'second']);
    expect(over(150, 80, 'b')).toEqual(['second', undefined, true, 'second']);
  });
  test('a tab goes between the labels, and nowhere into a page', () => {
    expect(over(40, 80, 'third', 'tab')).toEqual(['tabs', 0, false, undefined]);
    expect(over(200, 180, 'third', 'tab')).toEqual(['tabs', 2, true, undefined]);
    expect(over(315, 80, 'first', 'tab')).toEqual(['tabs', 3, false, undefined]);
    expect([over(40, 62, 'third', 'tab'), over(40, 40, 'third', 'tab')]).toEqual([['tabs', 0, false, undefined], ['tabs', 0, false, undefined]]);
    expect(over(100, 300, 'third', 'tab')).toEqual([null, 2, false, undefined]);
    expect(dropAt(all, { x: 125, y: 80 }, 'third', 'tab').line).toEqual({ x: 136, y: 60, w: 0, h: 44 });
  });
});

describe('in the outline', () => {
  const r = (name, depth, i, inside, index, more) => ({ name, depth, y: i * 40, h: 40, holds: false, open: false, count: 0, last: false, inside, index, ...more });
  const rows = [
    r('heading', 0, 0, null, 0),
    r('card', 0, 1, null, 1, { holds: true, open: true, count: 2 }),
    r('text', 1, 2, 'card', 0),
    r('row', 1, 3, 'card', 1, { holds: true, open: true, count: 1, last: true }),
    r('add', 2, 4, 'row', 0, { last: true }),
    r('empty', 0, 5, null, 2, { holds: true, last: true }),
  ];
  const drop = (x, y, moving) => {
    const { inside, at: place, where, depth, same } = dropInRows(rows, { x, y }, { left: 10, step: 20, moving });
    return [inside, place, where, depth, same];
  };
  test('before and after, and into what holds others', () => {
    expect(drop(100, 5)).toEqual([null, 0, 'before', 0, false]);
    expect(drop(100, 35)).toEqual([null, 1, 'after', 0, false]);
    expect(drop(100, 60)).toEqual(['card', 0, 'after', 1, false]);
    expect(drop(100, 220)).toEqual(['empty', 0, 'in', 1, false]);
    expect(drop(100, 999)).toEqual([null, 3, 'after', 0, false]);
  });
  test('further to the left is further out', () => {
    expect(drop(100, 195)).toEqual(['row', 1, 'after', 2, false]);
    expect(drop(45, 195)).toEqual(['card', 2, 'after', 1, false]);
    expect(drop(5, 195)).toEqual([null, 2, 'after', 0, false]);
  });
  test('not into itself', () => {
    expect(drop(100, 100, 'card')).toEqual([null, 1, 'before', 0, true]);
    expect(drop(100, 195, 'row')).toEqual(['card', 1, 'before', 1, true]);
    expect(dropInRows([], { x: 0, y: 0 })).toMatchObject({ inside: null, at: 0 });
  });
});
