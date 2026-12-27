import { beforeEach, expect, it, vi } from 'vitest';
import { emitNotesChanged } from '../../sync';
import { keepCount } from './count';

const store = vi.hoisted(() => new Map());
vi.mock('../../db', () => ({
  changeNote: async (id, fn) => {
    const next = fn(store.get(id));
    if (next !== undefined) store.set(id, next);
  },
}));
vi.mock('../../sync', () => ({ emitNotesChanged: vi.fn() }));

beforeEach(() => {
  store.clear();
  emitNotesChanged.mockClear();
});

it('puts how many comments are open on the note at once, and leaves the rest of it alone', async () => {
  store.set('a', { id: 'a', title: 'Garden', dirty: 1, comment_count: 3, comment_total: 3 });
  await keepCount('a', 2, 3); // one was resolved
  expect(store.get('a')).toEqual({ id: 'a', title: 'Garden', dirty: 1, comment_count: 2, comment_total: 3 });
  expect(emitNotesChanged).toHaveBeenCalledTimes(1);
});
it('writes nothing when the number is right already, or the note is gone', async () => {
  store.set('a', { id: 'a', comment_count: 2, comment_total: 3 });
  await keepCount('a', 2, 3);
  await keepCount('b', 1, 1);
  expect(emitNotesChanged).not.toHaveBeenCalled();
  expect([...store.keys()]).toEqual(['a']);
});
