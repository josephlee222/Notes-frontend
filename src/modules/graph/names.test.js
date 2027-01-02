import { describe, expect, it, vi } from 'vitest';
import { textWidth } from '../../graph';
import { halfWidth, OFFSET, placeNames, shortName } from './names';

vi.mock('../../lockedText', () => ({ isLocked: () => false }));
vi.mock('../../session', () => ({ onSignOut: () => {} }));

it('shortens a title to the room there is, which Japanese fills twice as fast', () => {
  expect(shortName('Garden plan', 16)).toBe('Garden plan');
  expect(shortName('Camera settings for a cloudy day', 16)).toBe('Camera settings\u2026');
  const long = shortName('\u4eac\u90fd\u306e\u5ead\u5712\u3081\u3050\u308a\u306e\u8a08\u753b', 16);
  expect(textWidth(long)).toBeLessThanOrEqual(16);
  expect(long.endsWith('\u2026')).toBe(true);
});

describe('which names there is room for', () => {
  const at = { hub: { x: 0, y: 0 }, close: { x: 20, y: 0 }, away: { x: 0, y: 200 } };
  const nodes = [{ id: 'close', degree: 1 }, { id: 'hub', degree: 5 }, { id: 'away', degree: 1 }];
  const names = new Map([['hub', 'Garden plan'], ['close', 'Watering cans'], ['away', 'Letter']]);
  const place = (more) => placeNames({ nodes, edges: [], at: (id) => at[id], view: { x: 0, y: 0, k: 1 }, names, fontSize: 12, width: 0, selected: null, near: null, ...more });
  const box = (id, side) => {
    const r = 12;
    const [dx, dy] = OFFSET[side](r, 12);
    const half = halfWidth(names.get(id), 12);
    return { l: at[id].x + dx - half, r: at[id].x + dx + half, t: at[id].y + dy - 12, b: at[id].y + dy };
  };

  it('are drawn without lying on each other', () => {
    const sides = place();
    expect(sides.get('hub')).toBe('below');
    expect(sides.get('away')).toBe('below');
    expect(sides.get('close')).toBe('above');
    const [a, b] = [box('hub', 'below'), box('close', 'above')];
    expect(a.t >= b.b || b.t >= a.b).toBe(true);
  });
  it('goes above the dot when a line runs through it below', () => {
    expect(place({ edges: [{ s: 'hub', t: 'away' }] }).get('hub')).toBe('above');
  });
  it('starts with the selected note and those linked with it', () => {
    const three = { hub: { x: 0, y: 0 }, close: { x: 10, y: 0 }, away: { x: 5, y: 1 } };
    const all = { at: (id) => three[id] };
    expect(place(all).has('hub')).toBe(true);
    expect([...place({ ...all, selected: 'away', near: new Set(['close']) }).keys()]).toEqual(['away', 'close']);
  });
  it('takes up more of it in a font with wide letters', () => {
    const near = { hub: { x: 0, y: 0 }, close: { x: 90, y: 0 }, away: { x: 0, y: 200 } };
    const sideOf = (wider) => place({ at: (id) => near[id], wider }).get('close');
    expect([sideOf(1), sideOf(1.7)]).toEqual(['below', 'above']);
  });
  it('leaves the names of quiet notes out while many are far away', () => {
    const many = Array.from({ length: 30 }, (_, i) => ({ id: `n${i}`, degree: i ? 1 : 4 }));
    const far = { nodes: many, names: new Map(many.map((n) => [n.id, n.id])), at: (id) => ({ x: Number(id.slice(1)) * 100, y: 0 }) };
    expect([...place({ ...far, view: { x: 0, y: 0, k: 0.8 } }).keys()]).toEqual(['n0']);
    expect(place({ ...far, view: { x: 0, y: 0, k: 1 } }).size).toBe(30);
  });
});
