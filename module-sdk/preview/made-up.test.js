import { expect, it, vi } from 'vitest';
import { fits, freshNotes, madeUpServer, view, wanted } from './made-up.js';

const code = (fn) => {
  try {
    fn();
  } catch (e) {
    return e.code;
  }
  return null;
};

it('finds, makes and changes notes', () => {
  const server = madeUpServer();
  const { notes, total } = server.answer('notes.list', { limit: 2 });
  expect(notes).toHaveLength(2);
  expect(total).toBeGreaterThan(5);
  expect(notes[0]).not.toHaveProperty('content');
  const { note } = server.answer('notes.create', { title: 'Water', content: '- [x] One\n- [ ] Two', tags: ['Home'] });
  expect(note).toMatchObject({ title: 'Water', tasks: { done: 1, total: 2 }, shared: false });
  expect(server.answer('notes.list', { query: 'water one' }).notes[0].id).toBe(note.id);
  expect(server.answer('notes.update', { id: note.id, title: 'Tea', updated_at: note.updated_at }).note.title).toBe('Tea');
  expect(server.answer('notes.updateMany', { ids: [note.id, 'nobody'], add_labels: ['Work'] })).toMatchObject({ notes: [{ tags: ['Home', 'Work'] }], failed: [{ id: 'nobody', code: 'not_found' }] });
});
it('refuses what the real one refuses', () => {
  const server = madeUpServer({ notes: freshNotes([{ title: 'Mine' }, { title: 'Theirs', permission: 'view' }, { title: 'Secret', locked: true }]) });
  const [mine, theirs, secret] = server.data.notes.map((n) => n.id);
  expect(code(() => server.answer('notes.update', { id: mine, title: 'x', updated_at: 'long ago' }))).toBe('conflict');
  expect(code(() => server.answer('notes.update', { id: theirs, title: 'x' }))).toBe('read_only');
  expect(code(() => server.answer('notes.get', { id: secret }))).toBe('locked');
  expect(code(() => server.answer('notes.get', { id: 'nobody' }))).toBe('http_404');
  expect(server.answer('notes.list', {}).notes.find((n) => n.id === secret).title).toBe(null);
});
it('keeps what a module stores, and knows when it changed meanwhile', () => {
  const keep = vi.fn();
  const server = madeUpServer({ keep });
  const { updated_at } = server.answer('storage.set', { key: 'data', value: { a: 1 }, updated_at: null });
  expect(server.answer('storage.get', { key: 'data' })).toEqual({ value: { a: 1 }, updated_at });
  expect(code(() => server.answer('storage.set', { key: 'data', value: {}, updated_at: 'other' }))).toBe('conflict');
  expect(keep).toHaveBeenCalledTimes(1);
  expect(code(() => server.answer('storage.set', { key: 'more', value: '今'.repeat(400_000) }))).toBe('storage_full');
  expect(server.answer('storage.list', {}).items.map((one) => one.key)).toEqual(['data']);
  server.startAfresh([]);
  expect(server.data).toEqual({ notes: [], storage: {}, gallery: [] });
});
it('has nothing in common with another one', () => {
  const [one, other] = [madeUpServer(), madeUpServer()];
  one.answer('notes.update', { id: 'sample-1', title: 'Changed' });
  one.answer('storage.set', { key: 'a', value: 1 });
  expect(other.data.notes[0].title).not.toBe('Changed');
  expect(other.data.storage).toEqual({});
  // (What it says is a copy: who changes that changes nothing.)
  one.answer('notes.get', { id: 'sample-1' }).note.tags.push('x');
  expect(one.data.notes[0].tags).not.toContain('x');
});
it('tells of changes a moment later, all at once', async () => {
  const server = madeUpServer();
  const heard = vi.fn();
  const stop = server.watch(heard);
  server.change('sample-1', { title: 'a' });
  server.change('sample-2', { title: 'b' });
  expect(heard).not.toHaveBeenCalled();
  await vi.waitFor(() => expect(heard).toHaveBeenCalled());
  expect(heard.mock.calls[0][0].map((c) => [c.id, c.type])).toEqual([['sample-1', 'updated'], ['sample-2', 'updated']]);
  stop();
});

it('finds words in labels too, and no note twice at the same time', () => {
  const server = madeUpServer({ notes: freshNotes([{ id: 'a', title: 'Kyoto', tags: ['Travel/Japan'] }, { id: 'b', title: 'Milk' }, { id: 'c', title: 'Japan', locked: true }]) });
  expect(server.answer('notes.list', { query: 'japan kyo' }).notes.map(({ id }) => id)).toEqual(['a']);
  const times = Array.from({ length: 20 }, () => server.answer('notes.update', { id: 'b', content: 'x' }).note.updated_at);
  expect(new Set(times).size).toBe(20);
  expect(times.toSorted()).toEqual(times);
});
it('says which notes were changed', () => {
  const keep = vi.fn();
  const server = madeUpServer({ notes: freshNotes([{ id: 'a', tags: ['Old'] }, { id: 'b' }]), keep });
  server.answer('labels.rename', { from: 'Old', to: 'New' });
  expect(keep).toHaveBeenLastCalledWith(server.data, [expect.objectContaining({ id: 'a', tags: ['New'] })]);
  server.answer('storage.set', { key: 'a', value: 1 });
  expect(keep).toHaveBeenLastCalledWith(server.data);
});
it('takes a note as a list has it', () => {
  const [note] = freshNotes([{ title: 'Trip', content: '# Trains\n- [ ] Book 📅 2027-02-01' }]);
  const short = view(note);
  expect(short).toMatchObject({ excerpt: 'Trains', due: '2027-02-01', tasks: { done: 0, total: 1 } });
  expect(view(short)).toEqual(short);
  expect(fits(short, wanted({ query: 'trains' }))).toBe(true);
  expect(fits(short, wanted({ query: 'plane' }))).toBe(false);
});
