import { describe, expect, it } from 'vitest';
import { along, distance, doodleOf, moved, pack, pathOf, read, strokesOf, unpack, write } from './strokes.js';
import { turned } from './geometry.js';

/** A wobbly spiral, as a finger would draw it. */
const spiral = Array.from({ length: 400 }, (_, i) => ({ x: 300 + Math.cos(i / 25) * i * 0.4 + ((i * 7) % 5) / 8, y: 200 + Math.sin(i / 25) * i * 0.4 + ((i * 11) % 5) / 8 }));
const zigzag = [0, 1, 2, 3, 4].flatMap((k) => Array.from({ length: 20 }, (_, i) => ({ x: k * 40 + i * 2, y: k % 2 ? 60 - i * 3 : i * 3 })));

describe('lines drawn by hand', () => {
  it('are written as numbers and read again', () => {
    const numbers = [0, 1, -1, 15, 16, -16, 1023, -40000, 7];
    expect(unpack(pack(numbers))).toEqual(numbers);
    expect(unpack('a b')).toEqual([]);
  });
  it('become a few curves that stay near the points', () => {
    for (const points of [spiral, zigzag]) {
      const line = write(points, 0.8);
      const drawn = along(line);
      for (const p of points) expect(distance(drawn, p)).toBeLessThan(1.6);
      expect(line.length).toBeLessThan(points.length * 1.6);
      expect(pathOf(line)).toMatch(/^M-?[\d.]+ -?[\d.]+(C(-?[\d.]+ ){5}-?[\d.]+)+$/);
    }
    expect(write(spiral).length).toBeLessThan(420);
  });
  it('may be a dot, or short', () => {
    expect(pathOf(write([{ x: 5, y: 7 }]))).toBe('M5 7l.01 0');
    expect(pathOf(write([{ x: 5, y: 7 }, { x: 5, y: 7 }]))).toBe('M5 7l.01 0');
    expect(read(write([{ x: 0, y: 0 }, { x: 3, y: 4 }])).curves).toHaveLength(1);
    expect(distance(along(write([{ x: 5, y: 7 }])), { x: 5, y: 10 })).toBe(3);
  });
  it('that aren’t any are left out', () => {
    for (const odd of ['', 'A', 'AAA', '!!', null, 5, undefined, 'g']) {
      expect(pathOf(odd)).toBe('');
      expect(along(odd)).toEqual([]);
    }
  });
  it('are one drawing that can be taken apart again', () => {
    const strokes = [['pen', 'ink', 6, write(spiral)], ['marker', '#e5484d', 20, write(zigzag)]];
    const doodle = doodleOf(strokes);
    const all = strokes.flatMap(([, , w, line]) => along(line).map((p) => [p, w / 2]));
    for (const [p, r] of all) {
      expect(Math.abs(p.x - doodle.x) + r).toBeLessThanOrEqual(doodle.w / 2);
      expect(Math.abs(p.y - doodle.y) + r).toBeLessThanOrEqual(doodle.h / 2);
    }
    const back = strokesOf(doodle, (p) => ({ x: p.x + doodle.x, y: p.y + doodle.y }));
    expect(back).toEqual(strokes);
    expect(doodleOf(back)).toEqual(doodle);
    expect(doodleOf([])).toBe(null);
    const big = strokesOf({ ...doodle, size: 2, turn: 90 }, (p) => { const q = turned({ x: p.x * 2, y: p.y * 2 }, 90); return { x: q.x, y: q.y }; });
    expect(big[0][2]).toBe(12);
    expect(doodleOf(big).w).toBeGreaterThan(doodle.h * 1.9);
  });
  it('move', () => {
    const line = write(zigzag);
    expect(moved(moved(line, (p) => ({ x: p.x + 10, y: p.y - 3 })), (p) => ({ x: p.x - 10, y: p.y + 3 }))).toBe(line);
    expect(moved('A', (p) => p)).toBe('A');
  });
});
