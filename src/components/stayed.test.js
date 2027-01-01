import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { stayed } from './stayed';

const inside = {};
const picture = () => ({ isConnected: true, contains: (x) => x === inside });
const send = (type, target) => window.dispatchEvent(Object.defineProperty(new Event(type), 'target', { value: target }));

/** Whether the picture opens when `meanwhile` happens before its viewer is here. */
async function opens(meanwhile, el = picture(), fails = false) {
  let arrive;
  const answer = stayed(el, new Promise((yes, no) => (arrive = fails ? () => no(new Error('offline')) : yes)));
  meanwhile(el);
  arrive();
  return answer;
}

beforeEach(() => vi.stubGlobal('window', new EventTarget()));
afterEach(() => vi.unstubAllGlobals());

test('a picture opens when its viewer comes late, also after another tap on it, and when that failed to load', async () => {
  expect(await opens(() => {})).toBe(true);
  expect(await opens(() => send('pointerdown', inside))).toBe(true);
  expect(await opens(() => {}, picture(), true)).toBe(true);
});

test('not any more when the person has gone on: a key, a press elsewhere, another note', async () => {
  expect(await opens(() => send('keydown', inside))).toBe(false);
  expect(await opens(() => send('pointerdown', {}))).toBe(false);
  expect(await opens((el) => (el.isConnected = false))).toBe(false);
});

test('without a picture the viewer is only fetched', async () => expect(await stayed(undefined, Promise.resolve())).toBe(false));
