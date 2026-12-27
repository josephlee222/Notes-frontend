import { describe, expect, it } from 'vitest';
import { cleanBar, shareOut } from './bar';

const ICON = 'M19 13h-6v6h-2z';
const wrong = (over) => {
  try {
    cleanBar({ rev: 1, title: 'Board', ...over });
  } catch (e) {
    return e.message;
  }
  return null;
};

describe('what a module puts in the app bar', () => {
  it('is taken over in the kinds the app draws, and nothing else', () => {
    expect(cleanBar({ rev: 1, title: '  My\n board ', html: '<b>', onPress: 'x' })).toEqual({
      rev: 1,
      title: 'My board',
      subtitle: undefined,
      depth: 0,
      menu: undefined,
      menuLabel: undefined,
      search: undefined,
      actions: [],
      progress: undefined,
      scrolled: false,
      cover: undefined,
    });
    const { actions, menu, search, progress, cover } = cleanBar({
      rev: 2,
      title: 'Board',
      menu: [{ heading: 'Boards' }, { label: 'Work', checked: 1, hint: 3, style: 'x' }, { divider: true, label: 'x' }],
      search: { value: 'a'.repeat(900), placeholder: 'Search', seen: 4 },
      actions: [{ id: 'filter', icon: ICON, label: 'Filter', badge: 2, menu: [] }, { id: 'undo', icon: ICON, label: 'Undo', badge: 0, on: 0 }],
      progress: 1.2,
      cover: 'dim',
    });
    expect(menu).toEqual([{ heading: 'Boards' }, { label: 'Work', icon: undefined, checked: true, hint: '3', danger: false, disabled: false, stay: false }, { divider: true }]);
    expect(search).toEqual({ value: 'a'.repeat(500), placeholder: 'Search', seen: 4 });
    expect(actions[0]).toMatchObject({ badge: '2', menu: [], on: undefined });
    expect(actions[1]).toMatchObject({ badge: undefined, menu: undefined, on: false });
    expect([progress, cover]).toEqual([1, 'dim']);
  });
  it('is refused with a sentence that says what is wrong', () => {
    expect(wrong({})).toBe(null);
    expect(wrong({ title: ' ' })).toMatch(/the title must be a text/);
    expect(wrong({ title: { toString: () => 'x' } })).toMatch(/the title/);
    expect(wrong({ rev: '1' })).toMatch(/rev/);
    expect(wrong({ depth: -1 })).toMatch(/depth/);
    expect(wrong({ depth: 1e9 })).toMatch(/depth/);
    expect(wrong({ progress: NaN })).toMatch(/progress/);
    expect(wrong({ menu: 'x' })).toMatch(/a menu must be a list/);
    expect(wrong({ menu: [null] })).toMatch(/an item of a menu/);
    expect(wrong({ menu: [{ label: 'x', icon: 'url(#a)' }] })).toMatch(/outline of an icon/);
    expect(wrong({ actions: [{ id: 'a', label: 'A', icon: '<path>' }] })).toMatch(/outline of an icon/);
    expect(wrong({ actions: [{ id: 'a', icon: ICON }] })).toMatch(/the label of an action/);
    expect(wrong({ actions: [1, 2].map(() => ({ id: 'a', icon: ICON, label: 'A' })) })).toMatch(/same id/);
    expect(wrong({ actions: Array.from({ length: 7 }, (_, i) => ({ id: `${i}`, icon: ICON, label: 'A' })) })).toMatch(/more than 6/);
    expect(() => cleanBar(undefined)).toThrow(TypeError);
  });
});

it('gives each action a place while there is room, and the last place to a menu of the rest', () => {
  expect(shareOut([1, 2], 2)).toEqual([[1, 2], []]);
  expect(shareOut([1, 2, 3], 2)).toEqual([[1], [2, 3]]);
  expect(shareOut([1, 2], 1)).toEqual([[], [1, 2]]);
  expect(shareOut([], 1)).toEqual([[], []]);
});
