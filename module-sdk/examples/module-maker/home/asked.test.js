// @vitest-environment jsdom
// What an admin was asked for, on the first page: how it stands, for as long as that says something.
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterAll, afterEach, expect, it, vi } from 'vitest';
import { error, storage } from '../state/testing.js';

const app = vi.hoisted(() => ({ asked: null }));
vi.mock('notes-sdk', async (original) => ({ ...(await original()), storage, packages: { asked: async () => app.asked() } }));
vi.mock('notes-kit/react', async (original) => ({ ...(await original()), TopBar: () => null }));
vi.mock('./ahead.js', () => ({ aheadWhenIdle: () => {} }));
vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }));
vi.stubGlobal('CompressionStream', undefined); // (jsdom has nothing to read what is packed)
afterAll(() => vi.unstubAllGlobals());
const { newProject } = await import('../model/project.js');
const { addProject, index, indexKept, packAs } = await import('../state/store.js');
const { Home } = await import('./Home.jsx');

const soon = () => act(() => new Promise((done) => setTimeout(done, 80)));
const tag = () => /Waiting for an admin|Declined/.exec(document.querySelector('[aria-labelledby=yours] li').textContent)?.[0];
let root;
afterEach(() => act(async () => root.unmount()));

it('is on the card until it is installed, or packed anew after it was declined', async () => {
  const water = { ...newProject({ name: 'Water' }), id: 'water', version: '1.0.0' };
  const key = await addProject(water);
  index.set(({ [key]: { id: _id, ...card } }) => ({ [key]: card })); // (as an older maker made it)
  await packAs(key, water).done;
  await indexKept(index);
  root = createRoot(document.body.appendChild(document.createElement('div')));
  app.asked = () => [{ id: 'water', version: '1.0.0', state: 'waiting', answer: '' }, { id: 'dice', version: '1.0.0', state: 'declined', answer: '' }];
  await act(async () => root.render(createElement(Home)));
  await soon();
  expect(tag()).toBe('Waiting for an admin');
  const lookAgain = async () => (await act(async () => document.dispatchEvent(new Event('visibilitychange'))), soon());
  for (const [asked, says] of [[[{ id: 'water', version: '1.0.0', state: 'declined' }], 'Declined'], [[{ id: 'water', version: '0.9.0', state: 'declined' }]], [[{ id: 'water', version: '1.0.0', state: 'installed' }]]]) {
    app.asked = () => asked;
    await lookAgain();
    expect(tag()).toBe(says);
  }
});
it('is not there in an older app', async () => {
  app.asked = () => Promise.reject(error('unknown_method'));
  root = createRoot(document.body.appendChild(document.createElement('div')));
  await act(async () => root.render(createElement(Home)));
  await soon();
  expect([document.querySelectorAll('[aria-labelledby=yours] li').length, tag()]).toEqual([1, undefined]);
});
