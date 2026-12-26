import { beforeEach, describe, expect, it, vi } from 'vitest';

const notes = new Map();
vi.mock('./db', () => ({
  derived: async (_, compute) => compute([...notes.values()]),
  putNote: async (n) => notes.set(n.id, n),
  changeNote: async (id, fn) => {
    const next = fn(notes.get(id));
    if (next) notes.set(id, next);
    return notes.get(id);
  },
}));
vi.mock('./sync', () => ({ emitNotesChanged: () => {}, scheduleSync: () => {}, newNote: (init) => ({ id: String(notes.size), ...init }) }));
vi.mock('./lock', () => ({}));
let labels = '[]';
globalThis.localStorage = { getItem: () => labels, setItem: (_, v) => (labels = v) };
const { createNote, fitTitle, getExtraLabels, renameLabel, TITLE_MAX, untouched, updateNote } = await import('./notes');

beforeEach(() => {
  notes.clear();
  labels = '[]';
});

describe('a title longer than the server keeps', () => {
  it('is cut between words, and loses nothing', () => {
    expect(fitTitle('Short')).toEqual(['Short', '']);
    const words = 'word '.repeat(80).trim();
    const [title, rest] = fitTitle(words);
    expect(title.length).toBeLessThanOrEqual(TITLE_MAX);
    expect(`${title} ${rest}`).toBe(words);
    const solid = `${'字'.repeat(254)}😀${'字'.repeat(9)}`;
    expect(fitTitle(solid)).toEqual(['字'.repeat(254), `😀${'字'.repeat(9)}`]);
    expect(fitTitle('x'.repeat(255))[1]).toBe('');
  });
  it('goes on at the top of the text of a new note', async () => {
    const n = await createNote({ title: `${'a'.repeat(250)} ${'b'.repeat(30)}`, content: 'text' });
    expect(n).toMatchObject({ title: 'a'.repeat(250), content: `${'b'.repeat(30)}\n\ntext` });
  });
});

it('updateNote: stored() runs once the note is stored, and not when nothing was', async () => {
  notes.set('a', { id: 'a', content: 'x' });
  const stored = vi.fn(() => expect(notes.get('a').content).toBe('y'));
  await updateNote('a', () => ({ content: 'y' }), stored);
  await updateNote('a', () => null, stored);
  await updateNote('nowhere', () => ({ content: 'z' }), stored);
  expect(stored).toHaveBeenCalledTimes(1);
});

it('untouched: a new blank note, not one that was emptied', () => {
  const at = '2026-12-26T10:00:00.000Z';
  const n = { title: '', content: '', created_at: at, updated_at: at };
  expect(untouched(n)).toBe(true);
  for (const p of [{ title: 'x' }, { content: 'x' }, { encrypted: {} }, { updated_at: '2026-12-26T10:00:02.000Z' }]) expect(untouched({ ...n, ...p })).toBe(false);
});

describe('renameLabel', () => {
  const tags = () => [...notes.values()].map((n) => n.tags);
  it('takes nested labels along', async () => {
    notes.set('a', { id: 'a', tags: ['Work', 'work/Ideas', 'Home'] }).set('b', { id: 'b', tags: ['workshop'] }).set('v', { id: 'v', tags: ['Work'], permission: 'view' });
    labels = '["Work/Empty"]';
    expect(await renameLabel('Work', 'Job')).toBe(true);
    expect(tags()).toEqual([['Job', 'Job/Ideas', 'Home'], ['workshop'], ['Work']]);
    expect(getExtraLabels()).toEqual(['Job/Empty']);
  });
  it('is refused when a label would get too long to keep', async () => {
    notes.set('a', { id: 'a', tags: ['p', `p/${'x'.repeat(240)}1`, `p/${'x'.repeat(240)}2`] });
    const before = tags();
    expect(await renameLabel('p', 'a much longer name')).toBe(false);
    expect(tags()).toEqual(before);
  });
});
