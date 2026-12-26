// What an account leaves on the device: its notes, and the files that wait to be sent.
import { beforeEach, expect, it, vi } from 'vitest';

let owner, notes, files, broken;
vi.mock('./db', () => ({
  getMeta: async () => owner,
  setMeta: async (key, id) => (owner = id),
  getAllNotes: async () => notes,
  getDirtyNotes: async () => notes.filter((n) => n.dirty),
  clearAll: async () => {
    notes = [];
    owner = undefined;
  },
}));
vi.mock('./uploads/store', () => ({
  countFiles: async () => files,
  clearFiles: async () => {
    if (broken) throw new Error('no storage');
    files = 0;
  },
}));
const stored = {};
vi.stubGlobal('window', {});
vi.stubGlobal('localStorage', new Proxy(stored, { get: (s, k) => ({ getItem: (x) => s[x] ?? null, removeItem: (x) => delete s[x] })[k] }));
const { claimDevice, endSession, unsentByOthers } = await import('./session');

beforeEach(() => {
  owner = 1;
  notes = [{ id: 'a', dirty: true }, { id: 'b' }, { id: 'c', dirty: true, purge: true }];
  files = 2;
  broken = false;
});

it('says how much of someone else would be lost', async () => {
  expect(await unsentByOthers(2)).toEqual({ notes: 1, files: 2 });
  expect(await unsentByOthers(1)).toEqual({ notes: 0, files: 0 });
});

it('signing out clears the files with the notes, and so does someone else signing in', async () => {
  await endSession();
  expect([notes, files]).toEqual([[], 0]);
  Object.assign(stored, { 'notes.draft.a': '{}' });
  owner = 1;
  files = 3;
  await claimDevice(2);
  expect([files, owner, stored]).toEqual([0, 2, {}]);
});

it('files that cannot be cleared do not stop signing out', async () => {
  broken = true;
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  await endSession();
  expect(notes).toEqual([]);
});
