// @vitest-environment jsdom
// What held everything up as somebody looked at it: a new page is how one comes back from that.
import { beforeEach, expect, it, vi } from 'vitest';
import { error, server, storage } from '../state/testing.js';

vi.mock('notes-sdk', async (original) => ({ ...(await original()), storage }));
const anew = async () => (vi.resetModules(), import('./looking.js'));
const isKept = (...ids) => vi.waitFor(() => expect(server.kept.get('looking').value).toEqual(ids));

beforeEach(() => void Object.assign(server, { kept: new Map(), fails: null, calls: [], count: 0 }));

it('is known before it runs, and until it went well', async () => {
  const one = await anew();
  expect(await one.mayRun('a')).toBe(true);
  await isKept('a'); // (the page may not get to say anything after this)
  const two = await anew();
  expect([await two.mayRun('a'), await two.mayRun('b')]).toEqual([false, true]);
  two.wentWell('b');
  await isKept('a');
  two.wentWell('a');
  await isKept();
  expect(await (await anew()).mayRun('a')).toBe(true);
});
it('only remembers the last ones, and runs also when it can not', async () => {
  const one = await anew();
  for (let i = 0; i < 25; i++) await one.mayRun(`n${i}`);
  expect(server.kept.get('looking').value).toHaveLength(20);
  server.fails = error('storage_full');
  expect(await (await anew()).mayRun('a')).toBe(true);
});
