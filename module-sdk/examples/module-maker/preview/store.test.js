import { describe, expect, it, vi } from 'vitest';
import { freshNotes, madeUpServer } from '../../../preview/made-up.js';
import { withFrom } from '../model/from.js';
import { newProject, setData, setLogic } from '../model/project.js';
import { makePreview, previewOf } from './store.js';

let n = 0;
const fresh = () => previewOf(`project ${++n}`);
const withData = (project, data) => Object.entries(data).reduce((p, [name, start]) => setData(p, name, { kind: 'number', start, keep: 'always' }), project);

it('is the same one for the same project', () => {
  const store = fresh();
  expect(previewOf(`project ${n}`)).toBe(store);
  store.set({ dark: true });
  expect(fresh().state.dark).toBe(null);
});
it('can be one that nobody else has', () => {
  const [one, other] = [makePreview(), makePreview()];
  one.server.answer('storage.set', { key: '$data', value: { glasses: 5 } });
  expect([one.server.data.storage.$data.value, other.server.data.storage.$data]).toEqual([{ glasses: 5 }, undefined]);
});
it('has a note to show, also when there are none to try it with', () => {
  const store = fresh();
  expect(store.noteNow().locked).toBe(false);
  store.set({ notes: 'none' });
  expect(store.server.data.notes).toEqual([]);
  expect(store.noteNow()).toMatchObject({ id: 'own', title: '' });
  expect(store.noteNow()).toBe(store.noteNow());
  expect(store.server.data.notes).toHaveLength(1);
});
it('starts with what was changed in the project, and keeps the rest', () => {
  const store = fresh();
  const project = withData(newProject(), { glasses: 0, goal: 8 });
  store.follow(project);
  store.server.answer('storage.set', { key: '$data', value: { glasses: 5, goal: 9, $day: 'x' } });
  store.follow(project);
  expect(store.server.data.storage.$data.value).toEqual({ glasses: 5, goal: 9, $day: 'x' });
  store.follow(withData(newProject(), { glasses: 0, goal: 10 }));
  expect(store.server.data.storage.$data.value).toEqual({ glasses: 5, $day: 'x' });
});
it('goes on to the next day, when there are days in it', () => {
  const store = fresh();
  expect(store.hasDay()).toBe(false);
  store.endDay();
  store.server.answer('storage.set', { key: '$data', value: { glasses: 5, $day: '2027-01-01' } });
  expect(store.hasDay()).toBe(true);
  store.endDay();
  expect(store.server.data.storage.$data.value).toEqual({ glasses: 5, $day: '2026-12-31' });
});
it('forgets all of it when told', () => {
  const store = fresh();
  const heard = vi.fn();
  store.onChange(heard);
  store.server.answer('storage.set', { key: '$data', value: { glasses: 5 } });
  store.kept.page = { at: [] };
  store.set({ code: 'a: 1', dark: true });
  store.startAfresh();
  expect(store.server.data.storage).toEqual({});
  expect(store.kept).toEqual({});
  expect(store.state).toMatchObject({ code: null, dark: true }); // (how it looks is no part of it)
  expect(heard).toHaveBeenCalledTimes(2);
});

describe("with the person's own notes", () => {
  const foreign = withFrom(setLogic(newProject(), 'main', { use: 'code', text: 'let x = 1;' }), { kind: 'file', what: 'module', name: 'Dice', code: true });
  /** An app with these notes, and the store that has them. */
  async function own(notes = freshNotes()) {
    const server = madeUpServer({ notes });
    const behind = { fails: null, was: JSON.stringify(server.data), now: () => JSON.stringify(server.data) };
    const ask = async (...call) => {
      if (behind.fails) throw Object.assign(new Error('No'), { code: behind.fails, data: {} });
      return server.answer(...call);
    };
    const sdk = { notes: { list: (params) => ask('notes.list', params), get: async (id) => (await ask('notes.get', { id })).note }, labels: { list: async () => (await ask('labels.list')).labels } };
    const store = fresh();
    await store.useMine(sdk, newProject());
    return { store, sdk, behind };
  }
  const messages = async (store) => {
    await new Promise((done) => setTimeout(done));
    return store.log.rows.map(({ text, times }) => [text, times]);
  };

  it('has them once they are there, and one of them beside it when it needs one', async () => {
    const { store } = await own();
    expect(store.state).toMatchObject({ notes: 'mine', mine: 'getting' });
    expect(store.noteNow()).toBe(null);
    await store.ready(false);
    expect(store.state.mine).toBe('here');
    const heard = vi.fn();
    store.onChange(heard);
    await store.ready(true);
    expect(heard).toHaveBeenCalledTimes(1); // (so that the note shows)
    const note = store.noteNow();
    expect(note).toMatchObject({ locked: false, content: expect.any(String) });
    await store.ready(true);
    expect(heard).toHaveBeenCalledTimes(1);
    const { notes } = await store.server.answer('notes.list', {});
    const other = notes.find(({ id, locked }) => id !== note.id && !locked);
    await store.openNote(other.id);
    expect(store.noteNow().id).toBe(other.id);
    expect((await store.look(note.id)).title).toBe(note.title);
  });
  it('says when there are none, when they can not be read, and when that was taken back', async () => {
    const none = await own([]);
    await none.store.ready(true);
    expect(none.store.state.mine).toBe('empty');
    const { store, behind } = await own();
    behind.fails = 'timeout';
    await expect(store.ready(true)).rejects.toMatchObject({ ownNotes: true });
    expect(store.state.mine).toBe('failed');
    behind.fails = null;
    store.again();
    await store.ready(true);
    expect(store.state.mine).toBe('here');
    behind.fails = 'consent_needed';
    store.again();
    await expect(store.ready(true)).rejects.toMatchObject({ ownNotes: true });
    expect(store.state.mine).toBe('ended');
  });
  it('changes them only here, and says so once for each start', async () => {
    const { store, behind } = await own();
    await store.ready(true);
    const { id } = store.noteNow();
    await store.server.answer('notes.update', { id, title: 'Another' });
    await store.server.answer('notes.create', { title: 'New' });
    store.write(id, { content: 'By hand' });
    store.write('gone', { content: 'x' });
    expect(store.noteNow()).toMatchObject({ title: 'Another', content: 'By hand' });
    expect(store.state.wrote).toBeGreaterThan(1);
    expect(await messages(store)).toEqual([['Only here, not in your notes.', 1]]);
    store.follow(newProject());
    await store.server.answer('notes.update', { id, pinned: true });
    expect(await messages(store)).toEqual([['Only here, not in your notes.', 2]]);
    expect(behind.now()).toBe(behind.was);
    store.again();
    await store.ready(true);
    expect(store.noteNow().title).not.toBe('Another');
  });
  it('is not for code of somebody else, also when that comes later', async () => {
    const { store, sdk } = await own();
    await expect(fresh().useMine(sdk, foreign)).rejects.toThrow();
    await store.ready(true);
    expect(store.leaveMine(newProject())).toBe(false);
    expect(store.leaveMine(foreign)).toBe(true);
    expect(store.state.notes).toBe('many');
    expect(store.server.data.notes.map(({ title }) => title)).toEqual(fresh().server.data.notes.map(({ title }) => title));
    expect(await messages(store)).toHaveLength(1);
    expect(store.leaveMine(foreign)).toBe(false);
  });
  it('goes back to made-up notes, as they were at first, and keeps what the module keeps', async () => {
    const { store } = await own();
    await store.ready(true);
    await store.server.answer('storage.set', { key: '$data', value: { glasses: 5 } });
    const late = store.server;
    store.set({ notes: 'many' });
    expect(store.server.data.storage.$data.value).toEqual({ glasses: 5 });
    expect(store.noteNow().title).toBeTruthy();
    await late.answer('notes.create', { title: 'Late' });
    expect(store.state.wrote).toBe(0);
    expect(await messages(store)).toEqual([]);
  });
});
