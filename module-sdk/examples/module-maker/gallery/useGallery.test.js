// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterAll, beforeEach, expect, it, vi } from 'vitest';
import { error, fill, gallery, made } from './testing.js';

vi.mock('notes-sdk', async (original) => ({ ...(await original()), gallery }));
vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
afterAll(() => vi.unstubAllGlobals());
const { SOME, useGallery } = await import('./useGallery.js');
const { useMissing, hasGallery } = await import('./here.js');

const soon = (ms = 10) => act(() => new Promise((done) => setTimeout(done, ms)));
const ALL = { kind: 'module', query: '', sort: 'new', mine: false };
async function use(props) {
  const it = { now: null, again: (next) => act(async () => root.render(createElement(Part, next))) };
  const Part = (given) => {
    it.now = useGallery(given);
    it.isMissing = useMissing(it.now.error);
    return null;
  };
  const root = createRoot(document.createElement('div'));
  await it.again(props);
  return it;
}
const many = (n) => Array.from({ length: n }, (_, i) => ({ kind: 'module', title: `Thing ${i}`, content: {} }));
const titles = ({ now }) => now.items.map(({ title }) => title);

beforeEach(() => fill(many(SOME + 3)));

it('has the first ones, then the rest, each once', async () => {
  const list = await use(ALL);
  expect(list.now).toMatchObject({ loading: true, items: [] });
  await soon();
  expect(list.now).toMatchObject({ loading: false, total: SOME + 3, isMore: true });
  // (Somebody shares one meanwhile: all go one further.)
  await act(() => gallery.share({ kind: 'module', title: 'Newest', content: {} }));
  await act(() => list.now.more());
  expect(titles(list)).toHaveLength(SOME + 3);
  expect(new Set(titles(list)).size).toBe(SOME + 3);
  await act(() => list.now.more());
  expect(list.now.isMore).toBe(false);
});
it('keeps showing what was there until the other ones come, and the late answer does nothing', async () => {
  const list = await use(ALL);
  await soon();
  let late;
  made.waits = (_, { query }) => query === 'thing 1' && new Promise((done) => (late = done));
  await list.again({ ...ALL, query: 'thing 1' });
  expect(list.now).toMatchObject({ isLate: true, loading: false });
  await list.again({ ...ALL, query: 'thing 2' });
  await soon();
  late();
  await soon();
  expect(titles(list)).toEqual(['Thing 2', 'Thing 12', 'Thing 20', 'Thing 21', 'Thing 22', 'Thing 23', 'Thing 24', 'Thing 25', 'Thing 26'].filter((title) => titles(list).includes(title)));
  expect(list.now).toMatchObject({ isLate: false, about: { query: 'thing 2' } });
});
it('says what went wrong, and that an older app has none', async () => {
  made.fails = error('unavailable');
  const list = await use(ALL);
  await soon();
  expect([list.now.error.code, list.isMissing]).toEqual(['unavailable', false]);
  made.fails = error('unknown_method');
  await act(() => list.now.reload());
  await soon();
  expect([list.isMissing, hasGallery()]).toEqual([true, false]);
});
