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
const { drafted, draftTyping, dropDraft, dropTyping, onSaveNow, onTyping, restoreDrafts, saveNow, withDraft, writeDraft } = await import('./unsaved');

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

describe('what is being typed in a module’s block', () => {
  const board = (cards) => `To do\n\n\`\`\`kanban\nTo do\n${cards}Done\n\`\`\`\n\nEnd`;
  const typed = (was, code) => onTyping(() => ({ language: 'kanban', was: `To do\n${was}Done`, code: `To do\n${code}Done` }));

  it('is in the note when the app starts again', async () => {
    const off = [onTyping(() => null), typed('- one\n', '- one\n- $& typed\n')];
    notes.set('a', T(board('- one\n')));
    draftTyping('a', T(board('- one\n')));
    await restoreDrafts();
    expect(notes.get('a').content).toBe(board('- one\n- $& typed\n'));
    expect(stored).toEqual({});
    off.forEach((f) => f());
  });

  it('gets a longer fence around it when a line of it would close the block', async () => {
    const off = typed('- one\n', '- one\n```js\nx()\n```\n');
    notes.set('a', T(board('- one\n')));
    draftTyping('a', T(board('- one\n')));
    await restoreDrafts();
    expect(notes.get('a').content).toBe('To do\n\n````kanban\nTo do\n- one\n```js\nx()\n```\nDone\n````\n\nEnd');
    off();
  });

  it('finds its block: an empty one, and past the same words elsewhere', async () => {
    const block = (was, code) => onTyping(() => ({ language: 'kanban', was, code }));
    for (const [was, text, code, now] of [
      ['', '# My kanban\n\n```kanban\n- a\n```\n\n```kanban\n```\n', '- x', '# My kanban\n\n```kanban\n- a\n```\n\n```kanban\n- x\n```\n'],
      ['', '```kanban\n\n```', '- x', '```kanban\n- x\n```'],
      ['- a', '```kanban\n- a\n- b\n```\n~~~kanban\n- a\n~~~', '- a\n- x', '```kanban\n- a\n- b\n```\n~~~kanban\n- a\n- x\n~~~'],
    ]) {
      const off = block(was, code);
      notes.set('a', T(text));
      draftTyping('a', T(text));
      await restoreDrafts();
      expect(notes.get('a').content).toBe(now);
      off();
    }
  });

  it('goes next to text that wasn’t stored yet either, whichever draft comes first', async () => {
    const off = typed('- one\n', '- one\n- typed\n');
    const now = T(`${board('- one\n')}, typed on`);
    const drafts = [() => writeDraft('a', now, T(board('- one\n'))), () => draftTyping('a', now)];
    for (const list of [drafts, [...drafts].reverse()]) {
      notes.set('a', T(board('- one\n')));
      list.forEach((f) => f());
      await restoreDrafts();
      expect(notes.get('a').content).toBe(`${board('- one\n- typed\n')}, typed on`);
    }
    off();
  });

  it('is left alone while its page may come back to it', async () => {
    const text = T(board('- one\n'));
    draftTyping('a', text); // nothing is being typed
    expect(stored).toEqual({});
    const off = typed('- one\n', '- one\n- typed\n');
    draftTyping('a', T('no such block here'));
    expect(stored).toEqual({});
    draftTyping('a', text);
    dropDraft('a'); // the note itself was stored
    expect(Object.keys(stored)).toHaveLength(1);
    expect(withDraft({ id: 'a', ...text })).toEqual(text);
    vi.resetModules();
    const next = await import('./unsaved'); // unless the app has just started: the note may open before restoreDrafts gets to it
    expect(next.withDraft({ id: 'a', ...text })).toEqual(T(board('- one\n- typed\n')));
    dropTyping('a');
    expect(stored).toEqual({});
    off();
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
