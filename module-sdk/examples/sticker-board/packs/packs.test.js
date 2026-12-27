import { describe, expect, it } from 'vitest';
import { PACKS, stickerOf } from './index.js';

// What README.md asks of a sticker, as far as it can be counted.
const SHAPES = new Set(['path', 'circle', 'ellipse', 'rect', 'polygon', 'line', 'g']);
const all = PACKS.flatMap((p) => p.stickers);
const broken = (test) => all.filter(test).map((s) => s.id);
const tags = (s) => [...s.art.matchAll(/<(\w+)([^>]*)>/g)].map(([, name, rest]) => ({ name, rest }));

describe('the stickers', () => {
  it('have an id each, and every set shows one of its own on its tab', () => {
    expect(all.length).toBeGreaterThan(80);
    expect(new Set(all.map((s) => s.id)).size).toBe(all.length);
    expect(PACKS.filter((p) => !p.stickers.some((s) => s.id === p.icon)).map((p) => p.id)).toEqual([]);
    expect(stickerOf('cat').name.en).toBe('Cat');
    expect(stickerOf('no such')).toBe(null);
  });
  it('are plain shapes in plain colours, that the edge can be drawn around', () => {
    expect(broken((s) => tags(s).some((t) => !SHAPES.has(t.name)))).toEqual([]);
    expect(broken((s) => /\b(?:id|class|style|filter|mask|clip-path|href|on\w+)=/.test(s.art))).toEqual([]);
    expect(broken((s) => [...s.art.matchAll(/(?:fill|stroke)="([^"]*)"/g)].some(([, c]) => c !== 'none' && !/^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(c)))).toEqual([]);
    expect(broken((s) => tags(s).some((t) => /\bstroke="#/.test(t.rest) && t.name !== 'g' && !/stroke-width=/.test(t.rest)))).toEqual([]);
    expect(broken((s) => tags(s).some((t) => t.name === 'g' && /stroke-width=/.test(t.rest)))).toEqual([]);
  });
  it('are small, and in a box of a size that the tray has room for', () => {
    expect(broken((s) => s.art.length > 2600)).toEqual([]);
    expect(broken(({ w = 120, h = 120 }) => !((w <= 240 && h <= 120) || (w <= 120 && h <= 200)))).toEqual([]);
  });
});
