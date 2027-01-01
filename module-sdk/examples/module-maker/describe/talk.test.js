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
  talk.came(had);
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
it('lays an answer over those before it only when more was asked for', async () => {
  const { laidOver } = await opened();
  const next = { files: { 'main.js': 'b();' }, gone: ['old.json'], cut: 'main.js' };
  expect(laidOver({ had: null }, next)).toEqual(next);
  expect(laidOver({ had, more: false }, next)).toEqual(next);
  expect(laidOver({ had, more: true }, null)).toBe(had);
  expect(laidOver({ had: { files: { ...files, 'old.json': '{}' }, gone: ['main.js', 'far.json'] }, more: true }, next)).toEqual({ files: { ...files, 'main.js': 'b();' }, gone: ['far.json', 'old.json'], cut: 'main.js' });
  const called = (name) => ({ files: { 'module.json': `{ "name": "${name}" }` }, gone: [], cut: null });
  expect(laidOver({ had: { ...had, files: { ...files, ...called('Water').files } }, more: true }, called('Tea'))).toEqual(called('Tea'));
  expect(laidOver({ had: { ...had, files: { ...files, ...called('Water').files } }, more: true }, called('Water')).files['main.js']).toBe('a();');
});
