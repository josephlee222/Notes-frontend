import { beforeEach, expect, it, vi } from 'vitest';
import { pagedList } from './pagedList';

vi.useFakeTimers();
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const settle = (ms = 5000) => vi.advanceTimersByTimeAsync(ms);
const ids = (n, from = 1) => Array.from({ length: n }, (_, i) => ({ id: `t${from + i}` }));

let state, states, list, server;
beforeEach(() => {
  states = [];
  list = pagedList((s) => states.push((state = s)));
  server = ids(65);
});
/** A server that has `server` in pages of 30, and answers after `slow` ms. */
const from = (slow = 100, only = () => true) => async (page) => {
  const all = server.filter(only);
  const items = all.slice((page - 1) * 30, page * 30);
  await wait(slow);
  return { items, more: page * 30 < all.length };
};
const seen = () => state.items.map((i) => i.id);

it('gives every item once, a page at a time', async () => {
  list.find(from());
  expect(state).toMatchObject({ items: null, busy: 'new' });
  await settle();
  expect(state).toMatchObject({ more: true, busy: null });
  expect(state.items).toHaveLength(30);
  list.next();
  list.next(); // (the end of the list came into view twice)
  expect(state.busy).toBe('more');
  await settle();
  expect(state.items).toHaveLength(60);
  list.next();
  await settle();
  expect(state.more).toBe(false);
  expect(list.next()).toBe(undefined);
  expect(seen()).toEqual(server.map((i) => i.id));
});

it('an older answer never replaces a newer one, and the list does not go blank meanwhile', async () => {
  list.find(from());
  await settle();
  states = [];
  list.find(from(2500, (i) => i.id.includes('1')));
  await settle(500);
  list.find(from(100, (i) => i.id === 't7'));
  await settle(200);
  expect(seen()).toEqual(['t7']);
  await settle();
  expect(seen()).toEqual(['t7']);
  expect(states.every((s) => s.items?.length)).toBe(true);
});

it('waits until someone stops typing', async () => {
  const load = vi.fn(from());
  for (let i = 0; i < 4; i++) {
    list.find(load, 300);
    await settle(150);
  }
  expect(load).not.toHaveBeenCalled();
  await settle();
  expect(load).toHaveBeenCalledTimes(1);
});

it('a next page that is on its way is dropped when something else is asked for', async () => {
  list.find(from());
  await settle();
  list.next();
  list.find(from(10, (i) => i.id === 't7'));
  await settle();
  expect(seen()).toEqual(['t7']);
});

it('misses nothing after one was taken out, and shows nothing twice when one came in', async () => {
  list.find(from());
  await settle();
  server = server.filter((i) => i.id !== 't3');
  list.change((items) => items.filter((i) => i.id !== 't3'));
  for (let i = 0; i < 4; i++) {
    list.next();
    await settle();
  }
  expect(seen()).toEqual(server.map((i) => i.id));
  list.find(from());
  await settle();
  server = [{ id: 'new' }, ...server];
  list.next();
  await settle();
  expect(new Set(seen()).size).toBe(state.items.length);
});

it('says why it failed: a page keeps what is there, a new question does not show the answer to another', async () => {
  list.find(from());
  await settle();
  const real = server;
  server = null; // an error
  list.next();
  await settle();
  expect(state).toMatchObject({ busy: null, more: true, error: expect.any(Error) });
  expect(state.items).toHaveLength(30);
  server = real;
  list.next();
  await settle();
  expect(state.items).toHaveLength(60);
  expect(state.error).toBe(null);
  server = null;
  list.find(from());
  await settle();
  expect(state).toMatchObject({ items: null, more: false, busy: null, error: expect.any(Error) });
});
