import { expect, it, vi } from 'vitest';
import { newProject, setData } from '../model/project.js';
import { previewOf } from './store.js';

let n = 0;
const fresh = () => previewOf(`project ${++n}`);
const withData = (project, data) => Object.entries(data).reduce((p, [name, start]) => setData(p, name, { kind: 'number', start, keep: 'always' }), project);

it('is the same one for the same project', () => {
  const store = fresh();
  expect(previewOf(`project ${n}`)).toBe(store);
  store.set({ dark: true });
  expect(fresh().state.dark).toBe(null);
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
