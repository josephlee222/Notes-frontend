import { beforeEach, describe, expect, it, vi } from 'vitest';
import { withLines, without } from './draw.js';
import { turned } from './geometry.js';
import { FRAMES, KINDS, kindOf, STYLES, strokesAt } from './kinds.js';
import { along, doodleOf, write } from './strokes.js';
import { linesOf } from './writing.js';

const at = { x: 0, y: 0, turn: 0, size: 1, z: 1 };
// (A letter is 10 wide here, a Japanese or Chinese one 20.)
const wide = (text) => [...text].reduce((n, c) => n + (c > '⺀' ? 20 : 10), 0);

beforeEach(() => {
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => ({ measureText: (text) => ({ width: wide(text) }) }) }) });
});

const line = (...points) => ['pen', 'ink', 6, write(points.map(([x, y]) => ({ x, y })))];
const drawing = (...lines) => ({ ...at, kind: 'doodle', ...doodleOf(lines) });
/** Where a line of a drawing is on the board. */
const places = (item, i) =>
  along(item.strokes[i][3]).map((p) => {
    const q = turned({ x: p.x * item.size * (item.flip ? -1 : 1), y: p.y * item.size }, item.turn);
    return { x: item.x + q.x, y: item.y + q.y };
  });
const near = (a, b) => [a.x - b.x, a.y - b.y].forEach((d) => expect(Math.abs(d)).toBeLessThan(0.001));

describe('the kinds of things', () => {
  it('leave alone what they do not know', () => {
    expect(kindOf({ ...at, kind: 'sticker', name: 'cat' })).toBe(KINDS.sticker);
    for (const it of [null, undefined, { ...at, kind: 'film' }, { ...at, kind: 'toString' }, { ...at, kind: 'sticker' }, { ...at, x: '1', kind: 'sticker', name: 'cat' }, { ...at, kind: 'photo', url: '/uploads/a.jpg' }, { ...at, kind: 'doodle', w: 1, h: 1, strokes: 'x' }, { ...at, kind: 'words', text: '' }])
      expect(kindOf(it)).toBe(null);
  });
  it('have a size, something to show and a name, in every frame and on everything that can be written on', () => {
    const things = [
      { kind: 'sticker', name: 'cat' },
      { kind: 'sticker', name: 'one that a newer version has' },
      { kind: 'emoji', name: '🦄' },
      drawing(line([0, 0], [30, 40])),
      ...FRAMES.map((f) => ({ kind: 'photo', url: '/uploads/a.jpg', w: 4, h: 3, frame: f.id })),
      { kind: 'photo', url: '/uploads/a.jpg', w: 4, h: 3, frame: 'gone' },
      ...STYLES.map((s) => ({ kind: 'words', text: 'Hello there', style: s.id, colour: 'blue' })),
      { kind: 'words', text: 'こんにちは' },
    ];
    for (const thing of things) {
      const item = { ...at, ...thing };
      const kind = kindOf(item);
      const { w, h } = kind.box(item);
      expect([w > 0, h > 0], JSON.stringify(thing)).toEqual([true, true]);
      expect(kind.parts(item).length).toBeGreaterThan(0);
      expect(kind.name(item)).not.toBe('');
      for (const tool of kind.tools?.(item) || []) if (tool.change) expect(kindOf(tool.change(item))).toBe(kind);
    }
  });
});

describe('a drawing', () => {
  it('is touched on its lines and not between them', () => {
    const item = drawing(line([0, 0], [100, 0]), line([0, 60], [100, 60]));
    expect(strokesAt(item, { x: 0, y: -30 }, 2)).toEqual([0]);
    expect(strokesAt(item, { x: 0, y: 30 }, 2)).toEqual([1]);
    expect(strokesAt(item, { x: 0, y: 0 }, 2)).toEqual([]);
  });
  it('stays where it is when lines are taken out, also turned, mirrored and bigger', () => {
    const item = { ...drawing(line([0, 0], [100, 0]), line([0, 60], [40, 60])), x: 500, y: -200, turn: 90, size: 2, flip: true };
    const rest = without(item, [0]);
    expect(rest.strokes.length).toBe(1);
    places(rest, 0).forEach((p, i) => near(p, places(item, 1)[i]));
    expect(without(item, [0, 1])).toBe(null);
  });
  it('stays as it is when more is drawn on it', () => {
    const item = { ...drawing(line([0, 0], [100, 0])), x: 10, y: 20, turn: 30, size: 2, edge: true };
    const more = withLines(item, [...item.strokes, line([0, 0], [200, 90])]);
    expect(more).toMatchObject({ kind: 'doodle', turn: 30, size: 2, edge: true, z: 1 });
    places(more, 0).forEach((p, i) => near(p, places(item, 0)[i]));
    near(places(more, 1)[0], { x: 10, y: 20 });
  });
});

describe('the lines of words', () => {
  const lines = (text, widest = 100) => linesOf(text, widest, wide);
  it('break at spaces, and keep the breaks that were made', () => {
    expect(lines('one two three')).toEqual(['one two', 'three']);
    expect(lines('one\n\ntwo\r\n')).toEqual(['one', '', 'two']);
    expect(lines('\n\n')).toEqual(['']);
    expect(lines('  hi  there ')).toEqual(['hi there']);
  });
  it('cut a word that is too long for one', () => {
    expect(lines('abcdefghijklmnopqrstuvwxyz')).toEqual(['abcdefghij', 'klmnopqrst', 'uvwxyz']);
    expect(lines('🦄'.repeat(9), 45).join('')).toBe('🦄'.repeat(9));
  });
  it('break Japanese and Chinese anywhere but before a full stop or after an opening quote', () => {
    expect(lines('今日はいい天気。')).toEqual(['今日はいい', '天気。']);
    expect(lines('今日はいい。天気')).toEqual(['今日はい', 'い。天気']);
    expect(lines('今日はい「天気」')).toEqual(['今日はい', '「天気」']);
  });
});
