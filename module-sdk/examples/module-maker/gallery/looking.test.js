// @vitest-environment jsdom
// What held everything up as somebody looked at it: a new page is how one comes back from that.
import { beforeEach, expect, it, vi } from 'vitest';
import { error, server, storage } from '../state/testing.js';

vi.mock('notes-sdk', async (original) => ({ ...(await original()), storage }));
const anew = async () => (vi.resetModules(), import('./looking.js'));
const soon = () => new Promise((done) => setTimeout(done, 20));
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
it('went well when somebody leaves, as nothing holds up a page that hears of that', async () => {
  const ways = [() => dispatchEvent(new Event('blur')), () => dispatchEvent(new KeyboardEvent('keydown', { key: 'r', ctrlKey: true })), () => dispatchEvent(new Event('pagehide'))];
  for (const leaves of ways) {
    const one = await anew();
    expect(await one.mayRun('a')).toBe(true);
    dispatchEvent(new KeyboardEvent('keydown', { key: 'r' }));
    await soon();
    await isKept('a');
    leaves();
    await isKept();
  }
  // (Pressing something in what runs isn't leaving.)
  const one = await anew();
  const frame = document.body.appendChild(Object.assign(document.createElement('iframe'), { tabIndex: 0 }));
  await one.mayRun('a');
  frame.focus();
  dispatchEvent(new Event('blur'));
  await soon();
  await isKept('a');
  frame.remove();
});
it('may run as often as one likes in the page that it began in', async () => {
  const one = await anew();
  expect([await one.mayRun('a'), await one.mayRun('a')]).toEqual([true, true]);
  expect(server.kept.get('looking').value).toEqual(['a']);
});
it('only remembers the last ones, and runs also when it can not', async () => {
  const one = await anew();
  for (let i = 0; i < 25; i++) await one.mayRun(`n${i}`);
  expect(server.kept.get('looking').value).toHaveLength(20);
  server.fails = error('storage_full');
  expect(await (await anew()).mayRun('a')).toBe(true);
});
