// @vitest-environment jsdom
// The two pages of what others share, as one uses them: what can be done with something, and where the keys are afterwards.
import { act, Activity, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterAll, afterEach, beforeEach, expect, it, vi } from 'vitest';
import { server, storage } from '../state/testing.js';
import { error, fill, gallery, made } from './testing.js';

const page = vi.hoisted(() => ({ bar: null, take: null, held: '' }));
vi.mock('notes-sdk', async (original) => ({ ...(await original()), storage, gallery }));
vi.mock('notes-kit/react', async (original) => ({ ...(await original()), TopBar: (props) => void (page.bar = props) }));
vi.mock('../preview/usePreview.js', () => ({ usePreview: () => ({ places: [], look: { palette: { mode: 'light' } }, player: { phase: 'shown' }, set: () => {} }) }));
vi.mock('../preview/Stage.jsx', async (original) => ({ ...(await original()), Stage: () => createElement('p', null, 'It runs') }));
vi.mock('./looking.js', () => ({ mayRun: async (id) => id !== page.held, wentWell: () => {} }));
vi.mock('./take.js', () => ({ addToYours: () => new Promise((done) => (page.take = done)) }));
vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} })); // (a phone)
vi.stubGlobal('CompressionStream', undefined); // (jsdom has nothing to read what is packed)
afterAll(() => vi.unstubAllGlobals());
const { newProject, putPart } = await import('../model/project.js');
const { default: LookPage } = await import('./LookPage.jsx');
const { default: GalleryPage } = await import('./GalleryPage.jsx');

const json = JSON.stringify(putPart(newProject({ name: 'Water' }), { type: 'text', name: 'hello', props: { text: 'Hi' } }, { screen: 'main' }));
const many = (n, more) => Array.from({ length: n }, (_, i) => ({ kind: 'module', title: `Thing ${i}`, content: { json }, takes: 0, ...more }));
const soon = (ms = 60) => act(() => new Promise((done) => setTimeout(done, ms)));
let root;
async function open(what, props) {
  root = createRoot(document.body.appendChild(document.createElement('div')));
  const draw = (mode) => act(async () => root.render(createElement(Activity, { mode }, createElement(what, props))));
  await draw('visible');
  await soon();
  return { leave: () => draw('hidden'), comeBack: async () => (await draw('visible'), soon()) };
}
const menu = () => page.bar.actions.at(-1).menu.filter(Boolean).map(({ label }) => label);
const button = (text) => [...document.querySelectorAll('button')].find((one) => one.textContent.startsWith(text));
const press = (one) => act(async () => (one.focus(), one.click()));

beforeEach(() => void Object.assign(server, { kept: new Map(), fails: null, calls: [], count: 0 }));
afterEach(async () => {
  await act(async () => root.unmount());
  document.body.replaceChildren();
});

it('what can not be shown can be reported all the same, and one’s own taken out', async () => {
  fill([{ kind: 'module', title: 'Broken', content: { json: 'x' } }, { kind: 'deck', title: 'Translations', content: {} }, { kind: 'module', title: 'Mine', content: {}, mine: true }, { kind: 'deck', title: 'My words', content: {}, mine: true }]);
  const has = [];
  for (const [i, { title }] of made.all.entries()) {
    await open(LookPage, { id: `shared-${i + 1}` });
    has.push([page.bar.title === title, ...menu()]);
    await act(async () => root.unmount());
  }
  expect(has).toEqual([[true, 'Report…'], [true, 'Report…'], [true, 'Stop sharing'], [true, 'Stop sharing']]);
});
it('a long name is there in full, on a phone too', async () => {
  const title = 'A name that is much too long for the bar of a phone';
  fill([{ kind: 'module', title, content: { json } }]);
  await open(LookPage, { id: 'shared-1' });
  expect(document.querySelector('h1').textContent).toBe(title);
});
it('what held everything up the last time runs when one wants that', async () => {
  fill(many(2));
  page.held = 'shared-1';
  await open(LookPage, { id: 'shared-1' });
  expect([document.body.textContent.includes('It runs'), menu()]).toEqual([false, ['Report…']]);
  await press(button('Run again'));
  expect(document.body.textContent).toContain('It runs');
  await act(async () => root.unmount());
  await open(LookPage, { id: 'shared-2' });
  expect(document.body.textContent).toContain('It runs');
});
it('a button that takes a while keeps the focus', async () => {
  fill([{ kind: 'part', title: 'Water', content: { json } }]);
  await open(LookPage, { id: 'shared-1' });
  const add = button('Add to My components');
  await press(add);
  expect([add.disabled, add.getAttribute('aria-busy')]).toEqual([false, 'true']);
  await act(async () => page.take(true));
  expect([add.textContent, add.disabled, add.getAttribute('aria-disabled'), document.activeElement === add]).toEqual(['Added', false, 'true', true]);
});
it('so does the one for more, also when none came, and the one to try it again', async () => {
  fill(many(30));
  made.fails = error('unavailable');
  await open(GalleryPage, {});
  await press(button('Try again'));
  expect(button('Try again').disabled).toBe(false);
  made.fails = null;
  await press(button('Try again'));
  await soon();
  made.fails = error('unavailable');
  const more = button('Show more');
  await press(more);
  expect(more.disabled).toBe(false);
  await soon();
  expect(document.activeElement).toBe(more);
});
it('says where one shares one’s own, which is another place for parts', async () => {
  const places = { Modules: 'Share a module: ⋮ on its card', Components: 'Share a component: Layout › My components › ⋮' };
  for (const all of [[], [...many(1), ...many(1, { kind: 'part' })]]) {
    fill(all);
    await open(GalleryPage, {});
    for (const [kind, place] of Object.entries(places)) {
      await press([...document.querySelectorAll('[role=radio], button')].find((one) => one.textContent === kind));
      await soon();
      expect(document.body.textContent).toContain(place);
    }
    await act(async () => root.unmount());
  }
  await open(GalleryPage, {});
});
it('who took one out goes on with the next one', async () => {
  fill(many(3, { mine: true }));
  const list = await open(GalleryPage, {});
  const titles = () => [...document.querySelectorAll('li button')].map((one) => /Thing \d/.exec(one.textContent)[0]);
  const [, second] = document.querySelectorAll('li button');
  const gone = titles()[1];
  await act(async () => second.focus());
  await list.leave();
  await gallery.remove(made.all.find(({ title }) => title === gone).id);
  await list.comeBack();
  expect(titles()).not.toContain(gone);
  expect(document.activeElement).toBe(document.querySelectorAll('li button')[1]);
});
