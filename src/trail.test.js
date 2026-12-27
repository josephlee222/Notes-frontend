import { beforeEach, describe, expect, it } from 'vitest';
import { beforeLeaving, cameTo, leave, overlaysUnder, stepsBackTo, usableOnTop, wentBack, wrote } from './trail';

const page = (key, path = '/', search = '') => ({ key, overlay: undefined, path, search });
const over = (entry, overlay) => ({ ...entry, overlay });
const list = (e) => e.path === '/';
const note = (e) => e.path.startsWith('/note/');

describe('the trail of the history', () => {
  beforeEach(() => cameTo(page('start' + Math.random())));

  it('counts the steps back to the list past the notes opened since', () => {
    wrote(page('l'), false);
    wrote(page('a', '/note/a'), true);
    wrote(page('b', '/note/b'), true);
    expect(stepsBackTo(list, note)).toBe(2);
  });

  it('lands on the entry of an open search, which is the nearest one of the list', () => {
    wrote(page('l'), false);
    wrote(over(page('l'), 'search'), true);
    wrote(page('a', '/note/a'), true);
    expect(stepsBackTo(list, note)).toBe(1);
  });

  it('says 0 when another page or nothing at all comes first', () => {
    wrote(page('l'), false);
    wrote(page('c', '/calendar'), true);
    wrote(page('a', '/note/a'), true);
    expect(stepsBackTo(list, note)).toBe(0);
    cameTo(page('unknown', '/note/z'));
    expect(stepsBackTo(list, note)).toBe(0);
  });

  it('forgets what was ahead when a page is opened after going back', () => {
    wrote(page('l'), false);
    wrote(page('a', '/note/a'), true);
    cameTo(page('l'));
    wrote(page('b', '/note/b'), true);
    expect(stepsBackTo(list, note)).toBe(1);
    cameTo(page('a', '/note/a')); // no longer known
    expect(stepsBackTo(list, note)).toBe(0);
  });

  it('knows which overlays are still open under a note', () => {
    wrote(page('l'), false);
    wrote(over(page('l'), 'search'), true);
    wrote(page('a', '/note/a'), true);
    wrote(page('b', '/note/b'), true);
    cameTo(page('a', '/note/a'));
    expect([...overlaysUnder()]).toEqual([undefined, 'search']);
    cameTo(page('l'));
    expect([...overlaysUnder()]).toEqual([undefined]);
  });

  it('finds the lowest entry that can serve again: with nothing over it that is still open, or another page', () => {
    const shut = new Set(['a', 'c', 'd']);
    const usable = () => usableOnTop((id) => shut.has(id));
    wrote(page('l'), false);
    expect(usable()).toBe(undefined);
    for (const id of ['a', 'b', 'c', 'd']) wrote(over(page('l'), id), true);
    expect(usable()).toBe('c');
    shut.add('b');
    expect(usable()).toBe('a');
    shut.delete('d');
    expect(usable()).toBe(undefined);
    cameTo(over(page('l'), 'b')); // (what is ahead doesn't count)
    expect(usable()).toBe('a');
    wrote(page('n', '/note/n'), true);
    expect(usable()).toBe(undefined);
  });

  it('tells Back from a page that was opened', () => {
    wrote(page('l'), true);
    expect(wentBack()).toBe(false);
    cameTo(page('l'));
    expect(wentBack()).toBe(true);
  });

  it('calls those who want to look before a page goes', () => {
    let calls = 0;
    const stop = beforeLeaving(() => calls++);
    leave();
    stop();
    leave();
    expect(calls).toBe(1);
  });
});
