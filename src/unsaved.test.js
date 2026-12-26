// Text the editor put in localStorage because the page was ending, and what becomes of it at the next start.
import { beforeEach, describe, expect, it, vi } from 'vitest';

const notes = new Map();
const copies = [];
vi.mock('./db', () => ({ getNote: async (id) => notes.get(id) }));
vi.mock('./sync', () => ({ keepCopy: async (n, { title, content }) => copies.push({ of: n.id, title, content }) }));
vi.mock('./notes', () => ({
  writable: (n) => !!n && !n.purge && n.permission !== 'view' && (!n.deleted || !n.permission),
  updateNote: async (id, fn) => {
    const fields = fn({ id, ...notes.get(id) });
    if (fields) notes.set(id, { ...notes.get(id), ...fields, dirty: true });
  },
}));
let user = 1;
vi.mock('./lock', () => ({ getDek: () => null }));
vi.mock('./session', () => ({ DRAFT_PREFIX: 'notes.draft.', currentAccount: () => user }));

const stored = {};
globalThis.localStorage = new Proxy(stored, {
  get: (s, k) => ({ getItem: (x) => s[x] ?? null, setItem: (x, v) => (s[x] = v), removeItem: (x) => delete s[x] })[k],
});
const { drafted, dropDraft, onSaveNow, restoreDrafts, saveNow, withDraft, writeDraft } = await import('./unsaved');

const T = (content, title = 'T') => ({ title, content });
beforeEach(() => {
  notes.clear();
  copies.length = 0;
  Object.keys(stored).forEach((k) => delete stored[k]);
  user = 1;
});

describe('drafts', () => {
  it('go into their note, next to what changed in it since', async () => {
    notes.set('a', { ...T('one\ntwo') }).set('b', { ...T('one\ntwo\nthree from the phone') }).set('c', { ...T('all of it') });
    writeDraft('a', T('one, typed on\ntwo'), T('one\ntwo'));
    writeDraft('b', T('one, typed on\ntwo'), T('one\ntwo'));
    writeDraft('c', T('all of it'), T('all')); // it did get stored after all
    await restoreDrafts();
    expect(notes.get('a')).toMatchObject({ content: 'one, typed on\ntwo', dirty: true });
    expect(notes.get('b').content).toBe('one, typed on\ntwo\nthree from the phone');
    expect(notes.get('c').dirty).toBeUndefined();
    expect(stored).toEqual({});
  });

  it('become a note of their own when theirs is gone, view only or deleted by its owner', async () => {
    notes.set('v', { ...T('theirs'), permission: 'view' }).set('t', { ...T('theirs'), permission: 'edit', deleted: true });
    writeDraft('v', T('mine'), T('theirs'));
    writeDraft('t', T('mine as well'), T('theirs'));
    writeDraft('gone', T('mine too'), T(''));
    writeDraft('empty', T('', ''), T('x'));
    await restoreDrafts();
    expect(copies).toEqual([{ of: 'v', ...T('mine') }, { of: 't', ...T('mine as well') }, { of: 'gone', ...T('mine too') }]);
    expect(stored).toEqual({});
  });

  it('of someone else, of a locked note or cut off half-way are thrown away', async () => {
    notes.set('a', T('a')).set('l', { ...T(''), locked: true }).set('x', T('x'));
    writeDraft('a', T('b'), T('a'));
    user = 2;
    writeDraft('l', T('secret'), T(''));
    stored['notes.draft.x.page'] = '{"user":2,"tit';
    stored['notes.theme'] = 'dark';
    await restoreDrafts();
    expect([...notes.values()].map((n) => n.content)).toEqual(['a', '', 'x']);
    expect(copies).toEqual([]);
    expect(stored).toEqual({ 'notes.theme': 'dark' });
  });

  it('show in their note when it is opened again before that', () => {
    const n = { id: 'a', ...T('one\ntwo\nfrom the phone') };
    expect(withDraft(n)).toEqual(T(n.content));
    writeDraft('a', T('one, typed on\ntwo'), T('one\ntwo'));
    expect(withDraft(n)).toEqual(T('one, typed on\ntwo\nfrom the phone'));
    expect(withDraft({ ...n, content: 'one, typed on\ntwo' })).toEqual(T('one, typed on\ntwo'));
    user = 2;
    expect(withDraft(n)).toEqual(T(n.content));
  });

  it('of another tab stay until their text is in the note', async () => {
    notes.set('a', T('one\ntwo'));
    writeDraft('a', T('one, typed here\ntwo'), T('one\ntwo'));
    vi.resetModules();
    const other = await import('./unsaved');
    dropDraft('b');
    other.writeDraft('a', T('one\ntwo, typed there'), T('one\ntwo'));
    other.dropDraft('a'); // stored there, without what this one has
    expect(drafted()).toEqual(['a']);
    expect(other.withDraft({ id: 'a', ...T('one\ntwo, typed there') })).toEqual(T('one, typed here\ntwo, typed there'));
    other.dropDraft('a');
    expect(drafted()).toEqual([]);

    writeDraft('a', T('one, typed here\ntwo'), T('one\ntwo'));
    other.writeDraft('a', T('one\ntwo, typed there'), T('one\ntwo'));
    await restoreDrafts();
    expect(notes.get('a').content).toBe('one, typed here\ntwo, typed there');
    expect(stored).toEqual({});
  });

  it('go once the note is stored', () => {
    writeDraft('a', T('b'), T('a'));
    dropDraft('a');
    expect(stored).toEqual({});
  });
});

it('saveNow waits for every open editor, whatever happens in one', async () => {
  const done = [];
  const off = [onSaveNow(async () => done.push('a')), onSaveNow(() => Promise.reject(new Error('no'))), onSaveNow(async () => done.push('c'))];
  await saveNow();
  expect(done).toEqual(['a', 'c']);
  off.forEach((f) => f());
  await saveNow();
  expect(done).toHaveLength(2);
});
