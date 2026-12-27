// Where files are used, from the server's answer and the notes on the device: a file may only be taken for unused when
// nothing says otherwise and everything could be looked at.
import { beforeEach, describe, expect, it, vi } from 'vitest';

const lock = vi.hoisted(() => ({ open: false }));
vi.mock('../../lock', () => ({
  getDek: () => (lock.open ? 'key' : null),
  encryptNote: async (text) => JSON.stringify(text),
  decryptNote: async (text) => (lock.open ? JSON.parse(text) : Promise.reject(new Error('Locked'))),
}));
vi.mock('../../notes', () => ({ owns: (n) => !n.permission || n.permission === 'owner' }));

const { lookThrough, placesOf, stateOf } = await import('./uses');

const ID = (n) => `1a2b3c4d-0000-4000-8000-${String(n).padStart(12, '0')}`;
const file = (n, used_in = []) => ({ id: `row${n}`, filename: `${ID(n)}.jpg`, used_in });
const pic = (n) => `text ![x](https://notes.example/uploads/${ID(n)}.jpg) more`;
let at = 0;
const note = (id, content, more) => ({ id, title: `Note ${id}`, content, tags: [], updated_at: `2026-12-20T00:00:${String(59 - at++).padStart(2, '0')}Z`, ...more });
const locked = (id, content, more) => note(id, '', { title: '', locked: true, encrypted: JSON.stringify({ title: `Secret ${id}`, content }), ...more });
const onServer = (n, more) => ({ type: 'note', id: n.id, title: n.title, trashed: false, shared: false, ...more });

async function look(notes, f) {
  const device = await lookThrough(notes);
  const places = placesOf(f, device);
  return { places: places.map((p) => `${p.type} ${p.id ?? ''}`.trim()), state: stateOf(places, device), all: places, device };
}

beforeEach(() => {
  lock.open = false;
  at = 0;
});

describe('where files are used', () => {
  it('finds them in the notes on the device, last edited first and Trash last, whatever address they have', async () => {
    const notes = [note('bin', pic(1), { deleted: true }), note('a', pic(1) + pic(2)), note('b', pic(1).toUpperCase()), note('c', `?w=320 /uploads/${ID(2)}.jpg?w=320`)];
    const f = file(1, [onServer(notes[1])]);
    expect(await look(notes, f)).toMatchObject({ places: ['note a', 'note b', 'note bin'], state: 'used' });
    expect(await look(notes, file(2))).toMatchObject({ places: ['note a', 'note c'], state: 'used' });
    expect(await look(notes, file(3))).toMatchObject({ places: [], state: 'unused' });
  });

  it('counts a note that only the server has with the picture, such as one changed on another device just now', async () => {
    const n = note('a', 'nothing here yet');
    expect(await look([n], file(1, [onServer(n)]))).toMatchObject({ places: ['note a'], state: 'used' });
  });

  it('counts a note that was not synced yet, and one the picture was taken out of offline only for its history', async () => {
    expect(await look([note('new', pic(1), { dirty: true })], file(1))).toMatchObject({ places: ['note new'], state: 'used' });
    const n = note('a', 'taken out', { dirty: true });
    expect(await look([n], file(1, [onServer(n)]))).toMatchObject({ places: ['history a'], state: 'unused' });
  });

  it('counts an uploaded file whose note can only take it later, because that is in Trash or locked', async () => {
    const waiting = (noteId, n) => ({ noteId, res: n && { url: `https://notes.example/uploads/${ID(n)}.png` } });
    const notes = [note('bin', '', { deleted: true }), locked('safe', ''), note('has', pic(3))];
    const device = await lookThrough(notes, [waiting('bin', 1), waiting('safe', 2), waiting('has', 3), waiting('gone', 4), waiting('bin')]);
    const places = (n) => placesOf(file(n), device).map((p) => `${p.type} ${p.id}`);
    expect([1, 2, 3, 4].map(places)).toEqual([['note bin'], ['note safe'], ['note has'], []]);
  });

  it('leaves history out for a file that is in use elsewhere', async () => {
    const n = note('b', pic(1));
    expect(await look([n], file(1, [{ ...onServer(note('a')), type: 'history' }]))).toMatchObject({ places: ['note b'], state: 'used' });
  });

  it('keeps comments, templates, modules and what others have', async () => {
    const used = [{ type: 'comment', id: 'a', title: 'A' }, { type: 'template', id: 't', title: 'T', mine: true }, { type: 'module', id: 'kanban' }, { type: 'other' }];
    expect(await look([], file(1, used))).toMatchObject({ places: ['comment a', 'template t', 'module kanban', 'other'], state: 'used' });
  });

  it('never calls a file unused while there are locked notes it cannot read', async () => {
    const notes = [note('a', pic(1)), locked('s', pic(2)), locked('s2', 'no picture')];
    expect(await look(notes, file(1))).toMatchObject({ state: 'used', device: { locked: 2, closed: 2 } });
    expect(await look(notes, file(2))).toMatchObject({ places: [], state: 'maybe' });
    expect(await look(notes, file(3, [{ type: 'history', id: 'a' }]))).toMatchObject({ places: ['history a'], state: 'maybe' });
  });

  it('looks into locked notes while they are unlocked, and forgets what it saw when they lock again', async () => {
    const notes = [locked('s', pic(2)), locked('w', '', { unsent: { base: { title: '', content: '' }, text: { title: '', content: pic(4) } } })];
    lock.open = true;
    const seen = await look(notes, file(2));
    expect(seen).toMatchObject({ places: ['note s'], state: 'used', device: { locked: 2, closed: 0 } });
    expect(seen.all[0]).toMatchObject({ locked: true, title: '' }); // its title stays a secret in the list
    expect(await look(notes, file(4))).toMatchObject({ places: ['note w'] }); // typed before this device knew of the lock
    expect(await look(notes, file(3))).toMatchObject({ state: 'unused' });
    lock.open = false;
    expect(await look(notes, file(2))).toMatchObject({ places: [], state: 'maybe' });
  });

  it('knows which notes others can open, from either side', async () => {
    const shared = async (n, f = file(1)) => (await look([n], f)).all[0].shared;
    expect(await shared(note('a', pic(1)))).toBe(false);
    expect(await shared(note('a', pic(1), { collaborator_count: 1 }))).toBe(true);
    expect(await shared(note('a', pic(1), { share_id: 'x' }))).toBe(true);
    expect(await shared(note('a', pic(1), { permission: 'view' }))).toBe(true);
    const n = note('a', pic(1));
    expect(await shared(n, file(1, [onServer(n, { shared: true })]))).toBe(true); // in a public notebook
    expect(await shared(note('a', pic(1), { share_id: 'x', deleted: true }))).toBe(false);
  });
});
