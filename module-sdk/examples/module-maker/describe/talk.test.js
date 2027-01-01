import { beforeEach, expect, it, vi } from 'vitest';
import { server, storage } from '../state/testing.js';

vi.mock('notes-sdk', async (original) => ({ ...(await original()), storage }));

const FIRST = { places: ['page'], languages: ['en'] };
const files = { 'module.json': '{}', 'main.json': '{}', 'main.js': 'a();' };
const had = { files, gone: [], cut: null };
const kept = () => server.kept.get('describe')?.value;
/** The maker as it opens: a page that was thrown away knows nothing but what is kept. */
async function opened() {
  vi.resetModules();
  const made = await import('./talk.js');
  return { ...made, begin: (of = null) => made.talkOf(of, FIRST) };
}
beforeEach(() => {
  server.kept.clear();
  server.fails = null;
  server.calls = [];
});

it('goes on where it was after the page was thrown away', async () => {
  const talk = await (await opened()).begin();
  talk.set({ wish: 'A water tracker', places: ['page', 'panel'] });
  expect(server.calls).toEqual(['get describe']); // (nothing is sent while somebody writes)
  talk.asked();
  await vi.waitFor(() => expect(kept()).toMatchObject({ of: null, wish: 'A water tracker', had: null }));
  talk.set({ text: 'The answer' });
  talk.came(had, 'The answer');
  await vi.waitFor(() => expect(kept().had).toEqual(had));

  const later = await (await opened()).begin();
  expect(later.state).toMatchObject({ step: 'answer', wish: 'A water tracker', places: ['page', 'panel'], text: '', had, more: false });
});
it('keeps what is asked for more, and lets go of it when it is done', async () => {
  const talk = await (await opened()).begin();
  talk.asked();
  talk.goOn(had);
  await vi.waitFor(() => expect(kept()).toMatchObject({ had, more: true }));
  const bringBack = talk.end();
  expect(talk.state).toMatchObject({ step: 'ask', wish: '', had: null, more: false });
  await vi.waitFor(() => expect(kept()).toBe(null));
  bringBack();
  expect(talk.state).toMatchObject({ step: 'answer', had, more: true });
  await vi.waitFor(() => expect(kept()).toMatchObject({ had, more: true }));
});
it('is another one for each project, and only the last one waits', async () => {
  const { begin } = await opened();
  const [one, other] = [await begin('a'), await begin()];
  one.set({ wish: 'Blue' });
  one.asked({ 'main.js': 5 });
  expect(other.state.wish).toBe('');
  expect(await begin('a')).toBe(one);
  other.asked();
  one.end();
  await vi.waitFor(() => expect(kept()).toMatchObject({ of: null }));
  const later = await opened();
  expect((await later.begin('a')).state.step).toBe('ask');
  expect((await later.begin()).state.step).toBe('answer');
});
it('opens without the storage, and keeps nothing that is very long', async () => {
  server.fails = Object.assign(new Error('no'), { code: 'forbidden' });
  const talk = await (await opened()).begin();
  expect(talk.state.step).toBe('ask');
  server.fails = null;
  talk.goOn({ ...had, files: { 'main.js': 'x'.repeat(200_000) } });
  await vi.waitFor(() => expect(kept()).toMatchObject({ had: null, more: false }));
  expect(talk.state.had.files['main.js']).toHaveLength(200_000);
});
it('keeps what came before when another answer is pasted in its place', async () => {
  const { begin, waiting } = await opened();
  const talk = await begin();
  const [first, next] = ['=== module.json ===\n{}\n=== main.js ===\na();', '=== main.js ===\nb();'];
  talk.asked();
  talk.set({ text: first });
  talk.came(had, first);
  // (It is still the same one when something is put right by hand, or more of it is pasted behind.)
  for (const text of [first.replace('a()', 'ab()'), `${first}\n${next}`, '']) talk.set({ text });
  expect(talk.state.had).toBe(null);
  talk.set({ text: next });
  expect(talk.state).toMatchObject({ text: next, had, more: false });
  const both = { ...had, files: { ...files, 'main.js': 'b();' } };
  talk.came(both, next);
  talk.set({ text: first });
  expect(talk.state.had).toBe(both);

  const bringBack = talk.end();
  talk.set({ text: next });
  expect(talk.state.had).toBe(null);
  bringBack();
  talk.set({ text: next });
  expect(talk.state.had).toBe(both);
  talk.asked();
  talk.set({ text: first });
  expect(talk.state.had).toBe(null);
  await vi.waitFor(() => expect(waiting.saving).toBe(false));
});
it('leaves the one that another window waits for', async () => {
  const [one, other] = [await opened(), await opened()];
  const [mine, theirs] = [await one.begin(), await other.begin()];
  mine.set({ wish: 'Tea' });
  mine.asked();
  await vi.waitFor(() => expect(kept()).toMatchObject({ wish: 'Tea' }));
  await other.waiting.load();
  theirs.set({ wish: 'Water' });
  theirs.asked();
  await vi.waitFor(() => expect(kept()).toMatchObject({ wish: 'Water' }));
  mine.end();
  one.waiting.flush();
  await vi.waitFor(() => expect(one.waiting.saving).toBe(false));
  expect(kept()).toMatchObject({ wish: 'Water' });
  theirs.end();
  other.waiting.flush();
  await vi.waitFor(() => expect(other.waiting.saving).toBe(false));
  expect(kept()).toBe(null);
});
