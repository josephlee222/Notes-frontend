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
      covers: 0,
      usedAt: 0,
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
    expect(wrong({ title: { toString: () => 'x' } })).toMatch(/the title/);
    expect(wrong({ rev: '1' })).toMatch(/rev/);
    expect(wrong({ depth: -1 })).toMatch(/depth/);
    expect(wrong({ depth: 1.5 })).toMatch(/depth/);
    expect(wrong({ progress: NaN })).toMatch(/progress/);
    expect(wrong({ menu: 'x' })).toMatch(/a menu must be a list/);
    expect(wrong({ menu: [null] })).toMatch(/an item of a menu/);
    expect(wrong({ menu: new Array(1) })).toMatch(/an item of a menu/);
    expect(wrong({ actions: new Array(1) })).toMatch(/an action/);
    expect(wrong({ menu: [{ label: 5 }] })).toMatch(/the label of an item/);
    expect(wrong({ menu: [{ label: 'x', icon: 'url(#a)' }] })).toMatch(/outline of an icon/);
    expect(wrong({ actions: [{ id: 'a', label: 'A', icon: '<path>' }] })).toMatch(/outline of an icon/);
    expect(wrong({ actions: [{ id: 'a', icon: ICON }] })).toMatch(/the label of an action/);
    expect(wrong({ actions: [{ id: 'a'.repeat(201), icon: ICON, label: 'A' }] })).toMatch(/the id of an action/);
    expect(wrong({ actions: [1, 2].map(() => ({ id: 'a', icon: ICON, label: 'A' })) })).toMatch(/same id/);
    expect(() => cleanBar(undefined)).toThrow(TypeError);
  });
  it('is cut where it is too long', () => {
    const many = (length, each) => Array.from({ length }, (_, i) => each(`${i}`));
    const bar = cleanBar({ rev: 1, title: 'a'.repeat(900), depth: 1e9, menu: many(301, (label) => ({ label })), actions: many(7, (id) => ({ id, icon: ICON, label: 'A' })), cover: 'clear', covers: 99 });
    expect([bar.title.length, bar.depth, bar.menu.length, bar.actions.length, bar.covers]).toEqual([200, 20, 300, 6, 20]);
  });
  it('keeps the id of an action as it is, and shows large numbers short', () => {
    const { actions } = cleanBar({ rev: 1, actions: [['Shopping  list ', 12500], ['b', 999], ['c', 0], ['d', 'Newest']].map(([id, badge]) => ({ id, badge, icon: ICON, label: 'A' })) });
    expect(actions.map((a) => [a.id, a.badge])).toEqual([['Shopping  list ', '999+'], ['b', '999'], ['c', undefined], ['d', 'Newe']]);
  });
  it('may do without words that a note doesn’t have', () => {
    const bar = cleanBar({ rev: 1, title: null, menu: [{ label: '' }, {}], search: { value: '' } });
    expect([bar.title, bar.menu[0].label, bar.menu[1].label, bar.search.placeholder]).toEqual([undefined, undefined, undefined, undefined]);
    expect(cleanBar({ rev: 1, title: ' ' }).title).toBe(undefined);
  });
  it('is covered as often as it says, and once when it doesn’t', () => {
    const covers = (more) => cleanBar({ rev: 1, ...more }).covers;
    expect([covers({}), covers({ covers: 3 }), covers({ cover: 'dim' }), covers({ cover: 'dim', covers: 2 }), covers({ cover: 'dim', covers: -1 }), covers({ cover: 'x', covers: 2 })]).toEqual([0, 0, 1, 2, 1, 0]);
  });
});

it('gives each action a place while there is room, and the last place to a menu of the rest', () => {
  expect(shareOut([1, 2], 2)).toEqual([[1, 2], []]);
  expect(shareOut([1, 2, 3], 2)).toEqual([[1], [2, 3]]);
  expect(shareOut([1, 2], 1)).toEqual([[], [1, 2]]);
  expect(shareOut([], 1)).toEqual([[], []]);
});
