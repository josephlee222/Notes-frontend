// @vitest-environment jsdom
// Admin › Features › Asked for, with a made-up server and account.
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { AuthContext } from '../AuthContext';
import AskedFor from './AskedFor';
import { Asks } from './packageAsks';

const ask = (name) => ({ ask: name, id: name.toLowerCase(), name, version: '1.0.0', size: 2048, by: { id: 'm', name: 'Mina' }, words: '', asked_at: '2026-12-31T10:00:00Z', file: true, code: null, installed: null, permissions: [], optional: [], slots: [{ type: 'page' }] });
let root;
let waiting;
let user;
let online;
const draw = () => root.render(createElement(AuthContext, { value: { user, updateUser, refreshUser: async () => {} } }, createElement(AskedFor, { modules: [], online, change: async () => {} })));
const updateUser = (change) => {
  user = change(user);
  draw();
};
const show = (connected = true) => {
  online = connected;
  return act(async () => draw());
};
const account = (n) => act(async () => updateUser(() => ({ asks_waiting: n }))); // what the person's account says
const names = () => [...document.querySelectorAll('[data-ask]')].map((card) => card.dataset.ask);
const button = (name) => [...document.querySelectorAll('button')].find((b) => b.textContent === name);
const press = (name) => act(async () => button(name).click());

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  waiting = [];
  user = { asks_waiting: 0 };
  vi.spyOn(Asks, 'waiting').mockImplementation(async () => waiting);
  root = createRoot(document.body.appendChild(document.createElement('div')));
});
afterEach(async () => {
  await act(async () => root.unmount());
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

it('shows what the badge counts, also what was asked for since', async () => {
  await show();
  expect([names(), Asks.waiting.mock.calls.length]).toEqual([[], 1]);
  waiting = [ask('Water'), ask('Tea')];
  await account(2);
  expect([names(), Asks.waiting.mock.calls.length]).toEqual([['Water', 'Tea'], 2]);
  waiting = [ask('Tea')]; // (somebody took one back just then)
  await account(3);
  await vi.waitFor(async () => {
    await act(() => new Promise((done) => setTimeout(done, 50)));
    expect(names()).toEqual(['Tea']); // (the other one's card goes first)
  });
  expect([user.asks_waiting, Asks.waiting.mock.calls.length]).toEqual([1, 3]);
});

it('keeps what is being written when the connection is gone for a moment', async () => {
  waiting = [ask('Water')];
  await show();
  await press('Decline');
  const field = await vi.waitFor(() => document.querySelector('[role=dialog] textarea') || Promise.reject(new Error('not yet')));
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(field, 'Not before March');
    field.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await show(false);
  expect([names(), button('Preview').disabled]).toEqual([['Water'], true]);
  await show(true);
  expect([document.querySelector('[role=dialog] textarea') === field, field.value, button('Preview').disabled]).toEqual([true, 'Not before March', false]);
});
