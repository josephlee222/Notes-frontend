import { describe, expect, it } from 'vitest';
import { PARTS } from '../made/parts/index.js';
import { canDo, canHappen, canHold, CATALOGUE, EVENTS, eventsOf, GROUPS, kindOf, propsOf, TILES, tileOf } from './catalogue.js';
import { withMadeUp } from './testing.js';

const small = Object.keys(PARTS).filter((type) => type !== 'unknown'); // (before the large ones are put in with them)
await import('../made/parts/more.js');
const types = (fits) => CATALOGUE.filter(fits).map((kind) => kind.type).sort();

describe('the catalogue', () => {
  it('has the parts that modules have, and knows which of them are in the bigger build only', () => {
    expect(types(() => true)).toEqual(Object.keys(PARTS).filter((type) => type !== 'unknown').sort());
    expect(types((kind) => !kind.large)).toEqual([...small].sort());
  });
  it('has no property twice', () => {
    for (const { type } of CATALOGUE) expect(new Set(propsOf(type).map((p) => p.key)).size).toBe(propsOf(type).length);
  });
  it('says nothing about a part that does not go together', () => {
    expect(types((kind) => kind.edited && !kind.valued)).toEqual([]);
    expect(types((kind) => kind.valued && !['number', 'text', 'yesno', 'date'].includes(kind.valued))).toEqual([]);
    expect(types((kind) => (kind.only || kind.repeats || kind.starts || kind.inside) && !kind.holds)).toEqual([]);
    expect(types((kind) => kind.repeats && !kind.props.some((prop) => prop.key === 'items'))).toEqual([]);
    // (What only holds some has one of them at first, and each of those knows that it belongs there.)
    expect(types((kind) => kind.only && (!kind.starts?.length || kind.only.some((type) => kindOf(type)?.inside !== kind.type)))).toEqual([]);
    expect(types((kind) => kind.inside && !kindOf(kind.inside)?.only?.includes(kind.type))).toEqual([]);
    expect(types((kind) => Object.keys(EVENTS).some((event) => kind[event] && !['boolean', 'string'].includes(typeof kind[event])))).toEqual([]);
    expect(types((kind) => kind.starts?.some(({ type, props = {} }) => !kindOf(type) || Object.keys(props).some((key) => !propsOf(type).some((prop) => prop.key === key))))).toEqual([]);
  });
  it('has tiles for the list of parts, each of a part with these properties', () => {
    const odd = TILES.filter(({ type, group, name, icon, about, props }) => {
      const known = propsOf(type);
      return !GROUPS.some(({ id }) => id === group) || !name || !icon || !about || Object.entries(props).some(([key, value]) => !known.some((prop) => prop.key === key && (!prop.options || prop.options.some((one) => one.value === value))));
    });
    expect(odd).toEqual([]);
    expect(new Set(TILES.map(({ name }) => name)).size).toBe(TILES.length);
    expect(types((kind) => !kind.inside && !TILES.some(({ type }) => type === kind.type))).toEqual([]);
  });
  it('tells what a part is called, also one that nobody knows', () => {
    expect(tileOf({ type: 'button', props: {} }).name).toBe('Button');
    expect(tileOf({ type: 'nope' })).toEqual({ name: 'nope' });
  });
  it('tells what can happen to a part, and how that is said', () => {
    expect(eventsOf('textField')).toEqual([{ event: 'edited', name: 'When it is changed' }, { event: 'pressed', name: 'When Enter is pressed' }]);
    expect(eventsOf('button')).toEqual([{ event: 'pressed', name: 'When pressed' }]);
    expect([eventsOf('heading'), eventsOf('nope')]).toEqual([[], []]);
    expect(eventsOf(undefined)).toEqual([{ event: 'pressed', name: 'When pressed' }]); // (a button in the app bar)
    expect([canHappen('button', 'pressed'), canHappen('button', 'edited'), canHappen('button', 'done')]).toEqual([true, false, false]);
  });
});

describe('parts that can do more, or be in some only', () => {
  withMadeUp();
  it('happen to have a time that is up, or cards that are moved', () => {
    expect(eventsOf('clock').map(({ event }) => event)).toEqual(['done']);
    expect(eventsOf('wall').map(({ event }) => event)).toEqual(['pressed', 'moved']);
  });
  it('can be told what others can not', () => {
    expect([canDo('clock', 'start'), canDo('clock', 'open'), canDo('box', 'open'), canDo('button', 'start'), canDo(undefined, 'start'), canDo('button', 'hide')]).toEqual([true, false, true, false, false, true]);
  });
  it('are only where they belong', () => {
    const can = (outer, type) => canHold(outer, type);
    expect([can(undefined, 'text'), can(null, 'boxes'), can('card', 'text'), can('row', 'boxes'), can('box', 'text'), can('box', 'boxes')]).toEqual(Array(6).fill(true));
    expect([can(undefined, 'box'), can('card', 'box'), can('box', 'box'), can('boxes', 'text'), can('boxes', 'boxes'), can('text', 'text')]).toEqual(Array(6).fill(false));
    expect(can('boxes', 'box')).toBe(true);
  });
});
