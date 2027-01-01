// @vitest-environment jsdom
// What held everything up as somebody looked at it: a new page is how one comes back from that.
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { error, server, storage } from '../state/testing.js';

vi.mock('notes-sdk', async (original) => ({ ...(await original()), storage }));
const anew = async () => (vi.resetModules(), import('./looking.js'));
const later = (ms) => vi.setSystemTime(Date.now() + ms);
const soon = () => new Promise((done) => setTimeout(done, 20));
const ids = () => Object.keys(server.kept.get('looking').value);
const isKept = (...all) => vi.waitFor(() => expect(ids()).toEqual(all));

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  Object.assign(server, { kept: new Map(), fails: null, calls: [], count: 0 });
});
afterEach(() => vi.useRealTimers());

it('is known before it runs, and until it went well', async () => {
  const one = await anew();
  expect(await one.mayRun('a')).toBe(true);
  await isKept('a'); // (the page may not get to say anything after this)
  later(6000);
  const two = await anew();
  expect([await two.mayRun('a'), await two.mayRun('b')]).toEqual([false, true]);
  two.wentWell('b');
  await isKept('a');
  two.wentWell('a');
  await isKept();
  expect(await (await anew()).mayRun('a')).toBe(true);
});
it('is not what somebody has only loaded again, unless it then holds everything up', async () => {
  await (await anew()).mayRun('a');
  later(4000);
  const two = await anew();
  // (Twice at once, as React does it while one works on it.)
  expect(await Promise.all([two.mayRun('a'), two.mayRun('a')])).toEqual([true, true]);
  later(6000);
  expect(await (await anew()).mayRun('a')).toBe(false);
});
it('went well when somebody leaves, as nothing holds up a page that hears of that', async () => {
  const ways = [() => dispatchEvent(new Event('blur')), () => dispatchEvent(new KeyboardEvent('keydown', { key: 'r', ctrlKey: true })), () => dispatchEvent(new Event('pagehide'))];
  for (const leaves of ways) {
    await (await anew()).mayRun('a');
    dispatchEvent(new KeyboardEvent('keydown', { key: 'r' }));
    await soon();
    await isKept('a');
    leaves();
    await isKept();
  }
  // (Pressing something in what runs isn't leaving.)
  const frame = document.body.appendChild(Object.assign(document.createElement('iframe'), { tabIndex: 0 }));
  await (await anew()).mayRun('a');
  frame.focus();
  dispatchEvent(new Event('blur'));
  await soon();
  await isKept('a');
  frame.remove();
});
it('only remembers the last ones, and runs also when it can not', async () => {
  const one = await anew();
  for (let i = 0; i < 25; i++) await one.mayRun(`n${i}`);
  expect(ids()).toHaveLength(20);
  expect(ids().at(-1)).toBe('n24');
  server.fails = error('storage_full');
  expect(await (await anew()).mayRun('a')).toBe(true);
});
