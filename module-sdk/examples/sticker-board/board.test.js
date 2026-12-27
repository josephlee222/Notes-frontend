import { describe, expect, it, vi } from 'vitest';
import { createBoard, PAPER } from './board.js';
import { onto } from './merge.js';

const at = (x, more = {}) => ({ kind: 'sticker', x, y: 0, turn: 0, size: 1, z: 1, ...more });
function setup() {
  const kept = new Map();
  let now = 0;
  const list = { get: (id) => kept.get(id) || null, get all() { return [...kept].filter(([, v]) => v); }, set: (things) => Object.entries(things).forEach(([id, v]) => kept.set(id, v)) };
  const onChange = vi.fn();
  return { kept, onChange, board: createBoard({ list, onChange, clock: () => now }), pass: (ms) => (now += ms) };
}

describe('the board', () => {
  it('undoes and redoes, step by step', () => {
    const { board, kept } = setup();
    board.change({ a: at(1.26) });
    board.change({ a: at(5), b: at(2) });
    board.change({ a: null });
    expect(kept.get('a')).toBe(null);
    expect(board.undo()).toEqual(['a']);
    expect(kept.get('a').x).toBe(5);
    board.undo();
    expect([kept.get('a').x, kept.get('b')]).toEqual([1.3, null]);
    board.undo();
    expect([board.canUndo, board.undo(), kept.get('a')]).toEqual([false, null, null]);
    board.redo();
    board.redo();
    expect([kept.get('a').x, kept.get('b').x, board.canRedo]).toEqual([5, 2, true]);
    board.change({ c: at(1) });
    expect(board.canRedo).toBe(false);
  });
  it('takes a key held down as one step', () => {
    const { board, kept, pass } = setup();
    board.change({ a: at(0) });
    for (let x = 1; x < 9; x++) {
      board.change({ a: at(x) }, { what: 'nudge' });
      pass(100);
    }
    board.undo();
    expect(kept.get('a').x).toBe(0);
    board.redo();
    expect(kept.get('a').x).toBe(8);
    board.change({ a: at(9) }, { what: 'nudge' });
    pass(2000);
    board.change({ a: at(10) }, { what: 'nudge' });
    board.undo();
    expect(kept.get('a').x).toBe(9);
  });
  it('takes back only what the step changed, not what came from another device since', () => {
    const { board, kept } = setup();
    const note = (x, text) => at(x, { kind: 'words', text, colour: 'yellow' });
    board.change({ a: note(0, 'Milk') });
    board.change({ a: note(50, 'Milk') });
    kept.set('a', note(50, 'Milk, bread'));
    board.undo();
    expect(kept.get('a')).toEqual(note(0, 'Milk, bread'));
    board.redo();
    expect(kept.get('a')).toEqual(note(50, 'Milk, bread'));
    // Taken away here, and there again with other words: it stays. The step before that is the next to go.
    board.change({ b: at(1) });
    board.change({ a: null });
    kept.set('a', note(3, 'Eggs'));
    expect(board.undo()).toEqual(['b']);
    expect([kept.get('a').text, kept.get('b')]).toEqual(['Eggs', null]);
  });
  it('keeps the lines of a drawing together with its middle', () => {
    const drawn = (...strokes) => at(strokes.length * 5, { kind: 'doodle', w: strokes.length, h: 9, strokes });
    expect(onto(drawn('a', 'b', 'c'), drawn('a', 'b'), drawn('a'))).toEqual(drawn('a', 'b', 'c'));
    expect(onto(drawn('a', 'b'), drawn('a', 'b'), drawn('a'))).toEqual(drawn('a'));
    // Moved on one side, with more lines on the other: both.
    expect(onto({ ...drawn('a', 'b'), x: 99 }, drawn('a', 'b'), drawn('a'))).toEqual({ ...drawn('a'), x: 94 });
    expect(onto(drawn('a', 'b'), drawn('a'), { ...drawn('a'), x: 65 })).toEqual({ ...drawn('a', 'b'), x: 70 });
    expect(onto({ ...drawn('a'), turn: 90 }, drawn('a'), drawn('a', 'b'))).toEqual({ ...drawn('a'), turn: 90 });
  });
  it('knows the order, and leaves the paper out of it', () => {
    const { board } = setup();
    board.change({ b: at(0, { z: 3 }), a: at(0, { z: 3 }), c: at(0, { z: -2 }), [PAPER]: { paper: 'cork' } });
    expect(board.items.map(([id]) => id)).toEqual(['c', 'a', 'b']);
    expect([board.top, board.bottom, board.paper]).toEqual([3, -2, 'cork']);
    board.undo();
    expect([board.top, board.bottom, board.paper]).toEqual([0, 0, null]);
  });
  it('learns where a photo is, for all steps, and forgets one that never came', () => {
    const { board, kept } = setup();
    const photo = { kind: 'photo', url: 'blob:1', waits: true };
    board.change({ p: at(0, photo) });
    board.change({ p: at(9, photo), copy: at(20, photo) });
    board.learn((item) => item.url === 'blob:1', { url: 'u' }, ['waits']);
    expect(kept.get('copy')).toEqual(at(20, { kind: 'photo', url: 'u' }));
    expect(kept.get('p')).toMatchObject({ x: 9, url: 'u' });
    expect(kept.get('p')).not.toHaveProperty('waits');
    board.undo();
    expect(kept.get('p')).toMatchObject({ x: 0, url: 'u' });
    board.change({ q: at(1), p: at(3, { kind: 'photo', url: 'u' }) });
    board.drop((item) => item.url === 'u');
    expect(kept.get('p')).toBe(null);
    board.undo();
    expect([kept.get('p'), kept.get('q'), board.canUndo]).toEqual([null, null, false]);
  });
});
