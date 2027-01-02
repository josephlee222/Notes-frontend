import { describe, expect, it } from 'vitest';
import { iconFile } from '../../model/generate.js';
import { findIcons, makeIcons, step } from './find.js';
import { GROUPS, ICONS } from './icons.js';
import { fromZero, outline } from './make.mjs';

const names = (query, icons = makeIcons()) => findIcons(icons, query).map((i) => i.name);

describe('the icons', () => {
  it('are each there once, in a group, with an outline that goes into icon.svg as it is', () => {
    expect(new Set(ICONS.map(([name]) => name)).size).toBe(ICONS.length);
    for (const [name, group, , d] of ICONS) {
      expect(GROUPS.some((g) => g.id === group)).toBe(true);
      expect(d, name).toMatch(/^M/i);
      expect(iconFile({ d })).toContain(`d="${d}"`);
    }
  });
  it('keep their places when several paths become one', () => {
    expect(fromZero('m3 2 2.01 18.23z')).toBe('M3 2l2.01 18.23z');
    expect(fromZero('m3.5.5-1 2')).toBe('M3.5 .5l-1 2');
    expect(fromZero('m3 2v4')).toBe('M3 2v4');
    expect(fromZero('M3 2v4')).toBe('M3 2v4');
    expect(outline(`(0, _jsxRuntime.jsx)("path", { d: "M1 1h2z" }, "0"), (0, _jsxRuntime.jsx)("circle", { cx: "5", cy: "6", r: "2" }, "1")`)).toBe('M1 1h2zM3 6a2 2 0 1 0 4 0a2 2 0 1 0 -4 0z');
    expect(() => outline(`(0, _jsxRuntime.jsx)("path", { d: "M1 1h2z", opacity: ".3" })`)).toThrow('opacity');
  });
  it('are found by their names and by other words, the best first', () => {
    expect(names('trophy')[0]).toBe('EmojiEvents');
    expect(names('glass wa')[0]).toBe('LocalDrink');
    expect(names('fire').slice(0, 3)).toContain('LocalFireDepartment');
    expect(names('Heart')[0]).toBe('Favorite');
    expect(names('one less')[0]).toBe('Remove');
    expect(names('restart')[0]).toBe('RestartAlt');
    expect(names('start again')).toContain('RestartAlt');
    expect(names('xyzzy')).toEqual([]);
    expect(names('  ')).toHaveLength(ICONS.length);
  });
  it('are found in the language of the person', () => {
    const icons = makeIcons((word) => ({ water: '水', clock: '時計' })[word.toLowerCase()]);
    expect(names('水', icons)).toContain('LocalDrink');
    expect(names('時計', icons)).toContain('Schedule');
    expect(names('clock', icons)).toContain('Schedule');
  });
});

describe('the keys in the grid', () => {
  const go = (at, key) => step([7, 2, 5], 4, at, key);
  it('go beside each other through all groups', () => {
    expect([go(0, 'ArrowLeft'), go(6, 'ArrowRight'), go(13, 'ArrowRight'), go(5, 'Home'), go(5, 'End')]).toEqual([0, 7, 13, 0, 13]);
  });
  it('go up and down in a column, as far as there is one', () => {
    expect([go(1, 'ArrowDown'), go(3, 'ArrowDown'), go(5, 'ArrowDown'), go(6, 'ArrowDown'), go(8, 'ArrowDown'), go(13, 'ArrowDown')]).toEqual([5, 6, 8, 8, 10, 13]);
    expect([go(5, 'ArrowUp'), go(8, 'ArrowUp'), go(12, 'ArrowUp'), go(2, 'ArrowUp')]).toEqual([1, 5, 8, 2]);
  });
});
