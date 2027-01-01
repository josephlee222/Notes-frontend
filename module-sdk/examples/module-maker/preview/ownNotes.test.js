// @vitest-environment jsdom
// What is asked before the preview gets the person's own notes, and in which order.
import { beforeEach, expect, it, vi } from 'vitest';

const app = vi.hoisted(() => ({ has: [], can: ['notes.read', 'labels.read'], ask: null, show: null, said: [] }));
vi.mock('notes-sdk', async (real) => ({ ...(await real()), permissions: { has: (name) => app.has.includes(name), canAsk: (name) => app.can.includes(name), ask: (...names) => app.ask(...names) } }));
vi.mock('notes-kit/react', async (real) => ({ ...(await real()), show: (...all) => app.show(...all), snack: (text) => app.said.push(text) }));

const { withFrom } = await import('../model/from.js');
const { newProject, setLogic } = await import('../model/project.js');
const { canTryOwn, tryOwn } = await import('./ownNotes.js');
const { IsItYours, NotWithThis } = await import('./OwnDialogs.jsx');

const written = setLogic(newProject(), 'main', { use: 'code', text: "when.opens(async () => console.log(await notes.list()));" });
const from = (kind) => withFrom(written, { kind, what: 'module', name: 'Dice', code: true });
/** The preview of this project, and what is done with it. */
function preview(project) {
  const store = { useMine: vi.fn(async () => {}) };
  const editor = { project };
  const change = vi.fn((fn) => void (editor.project = fn(editor.project)));
  return { editor, store, change };
}

beforeEach(() => {
  Object.assign(app, { has: [], can: ['notes.read', 'labels.read'], ask: vi.fn(async () => true), show: vi.fn(async () => undefined), said: [] });
});

it('is there for a module that has to do with notes, where the app can ask', () => {
  expect(canTryOwn(newProject())).toBe(false);
  expect(canTryOwn(written)).toBe(true);
  app.can = ['notes.read'];
  expect(canTryOwn(written)).toBe(false);
  app.has = ['labels.read'];
  expect(canTryOwn(written)).toBe(true);
});
it("asks the app for what it takes, and only that", async () => {
  const p = preview(written);
  expect(await tryOwn(p)).toBe(true);
  expect(app.show).not.toHaveBeenCalled();
  expect(app.ask.mock.calls).toEqual([['notes.read', 'labels.read']]);
  expect(p.store.useMine).toHaveBeenCalledWith({ notes: expect.any(Object), labels: expect.any(Object) }, written);
});
it('leaves it as it is when the app is told no, and says when it goes wrong', async () => {
  const p = preview(written);
  app.ask = vi.fn(async () => false);
  expect(await tryOwn(p)).toBe(undefined);
  app.ask = vi.fn(async () => Promise.reject(new Error('x')));
  expect(await tryOwn(p)).toBe(undefined);
  expect(app.said).toHaveLength(1);
  expect(p.store.useMine).not.toHaveBeenCalled();
});
it('never gives them to code out of the gallery', async () => {
  const p = preview(from('gallery'));
  app.show = vi.fn(async () => true);
  expect(await tryOwn(p)).toBe(undefined);
  expect(app.show).toHaveBeenCalledWith(NotWithThis, { name: 'Dice' });
  expect(app.ask).not.toHaveBeenCalled();
  expect(p.store.useMine).not.toHaveBeenCalled();
});
it('asks about code out of a file, and only once when it is theirs', async () => {
  const p = preview(from('file'));
  expect(await tryOwn(p)).toBe(undefined);
  expect(app.show).toHaveBeenCalledWith(IsItYours, { name: 'Dice' });
  expect(app.ask).not.toHaveBeenCalled();
  expect(p.change).not.toHaveBeenCalled();
  app.show = vi.fn(async () => true);
  expect(await tryOwn(p)).toBe(true);
  expect(p.store.useMine).toHaveBeenCalledWith(expect.anything(), p.editor.project);
  expect(p.editor.project).not.toHaveProperty('from');
  await tryOwn(p);
  expect(app.show).toHaveBeenCalledTimes(1);
});
