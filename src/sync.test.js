// Sync keeps going when the server refuses one note, and the API retries gateway errors once.
import { createHash } from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const store = new Map();
const meta = new Map();
vi.mock('./db', () => ({
  onExternalChange: () => {},
  getDirtyNotes: async () => [...store.values()].filter((n) => n.dirty),
  getNote: async (id) => store.get(id),
  putNote: async (n) => store.set(n.id, n),
  deleteNoteLocal: async (id) => store.delete(id),
  changeNote: async (id, fn) => {
    const next = fn(store.get(id));
    if (next === null) store.delete(id);
    else if (next) store.set(id, next);
    return store.get(id);
  },
  storeRemoteNotes: async (notes, prep) => notes.forEach((n) => !store.get(n.id)?.dirty && store.set(n.id, prep(n))),
  getMeta: async (k) => meta.get(k),
  setMeta: async (k, v) => meta.set(k, v),
}));
vi.mock('./live', () => ({ liveCovers: () => false }));
vi.mock('./session', () => ({ onSignOut: () => {}, sessionEpoch: () => 0, signingOut: () => false, sessionSignal: () => new AbortController().signal }));

const put = vi.fn();
const mine = vi.fn();
let remote = [];
vi.mock('./api', async (orig) => ({
  ...(await orig()),
  getToken: () => 't',
  Api: { putNote: (n) => put(n), patchMine: (id, b) => mine(id, b), purgeNote: async () => {}, listNotes: async () => ({ notes: remote, server_time: '2026-12-12T00:00:00Z' }) },
}));

const { sync, subscribeSync, onServerChanges } = await import('./sync');
const { ApiError } = await import('./api');

const note = (id, extra = {}) => ({ id, title: id, content: 'text', base_title: id, base_content: 'text', updated_at: '2026-12-12T00:00:00Z', dirty: true, ...extra });
let status;
subscribeSync((s) => (status = s.status));

beforeEach(() => {
  store.clear();
  meta.clear();
  put.mockReset();
  remote = [];
  globalThis.navigator ??= {};
  Object.defineProperty(globalThis.navigator, 'onLine', { value: true, configurable: true });
});

describe('sync with a refused note', () => {
  it('sends the other notes and still downloads', async () => {
    store.set('a', note('a'));
    store.set('b', note('b'));
    put.mockImplementation(async (p) => {
      if (p.id === 'a') throw new ApiError('Note is too large', 413);
      return { ...p };
    });
    await sync();
    expect(put).toHaveBeenCalledTimes(2);
    expect(store.get('b').dirty).toBe(false);
    expect(store.get('a').dirty).toBe(true);
    expect(store.get('a').sync_error).toBe('Note is too large');
    expect(meta.get('since')).toBe('2026-12-12T00:00:00Z');
    expect(status).toBe('synced');
  });

  it('keeps unsent text of a shared note you lost access to as your own note', async () => {
    store.set('s', note('s', { permission: 'edit', content: 'my new words' }));
    put.mockImplementation(async (p) => {
      if (p.id === 's') throw new ApiError('Note not found', 404);
      return { ...p };
    });
    await sync();
    expect(store.has('s')).toBe(false);
    const copy = [...store.values()].find((n) => n.title === 's (unsaved copy)');
    expect(copy.content).toBe('my new words');
    expect(copy.permission).toBeUndefined();
  });

  it('drops a lost shared note without a copy when its text is unchanged', async () => {
    store.set('s', note('s', { permission: 'edit', pinned: true }));
    put.mockRejectedValue(new ApiError('You only have view access', 403));
    await sync();
    expect(store.size).toBe(0);
  });

  it('sends a collaborator\'s own settings but not the owner\'s', async () => {
    store.set('s', note('s', { permission: 'edit', pinned: true, tags: ['x'], locked: true }));
    put.mockImplementation(async (p) => ({ ...p }));
    await sync();
    const sent = put.mock.calls[0][0];
    for (const k of ['is_template', 'locked', 'deleted', 'encrypted']) expect(sent).not.toHaveProperty(k);
    expect(sent).toMatchObject({ pinned: true, tags: ['x'], content: 'text' });
  });

  it('sends only personal settings for a view-only note', async () => {
    store.set('v', note('v', { permission: 'view', archived: true, content: 'not mine to change' }));
    mine.mockImplementation(async (id, body) => ({ ...note(id, { permission: 'view' }), ...body, dirty: undefined }));
    await sync();
    expect(put).not.toHaveBeenCalled();
    expect(mine).toHaveBeenCalledWith('v', { pinned: false, archived: true, color: null, tags: [], reminder_at: null });
    expect(store.get('v')).toMatchObject({ archived: true, dirty: false });
  });

  it('stops on a server error and tries again later', async () => {
    store.set('a', note('a'));
    store.set('b', note('b'));
    put.mockRejectedValue(new ApiError('Request failed (500)', 500));
    await sync();
    expect(put).toHaveBeenCalledTimes(1);
    expect(store.get('a').sync_error).toBeUndefined();
    expect(status).toBe('error');
  });
});

describe('the text an edit is sent with', () => {
  const later = '2026-12-12T00:00:05Z';
  const edit = (id, content) => store.set(id, { ...store.get(id), content, updated_at: new Date(Date.parse(store.get(id).updated_at) + 1000).toISOString(), dirty: true });

  it('after an edit made while the last one was being saved: the text that was sent, not the old one or the answer', async () => {
    store.set('a', note('a', { content: 'Dear diary', base_content: 'Dear' }));
    put.mockImplementationOnce(async (p) => {
      edit('a', 'Dear diary today');
      return { ...p, content: 'Dear diary\nfrom the phone', updated_at: later };
    });
    await sync();
    expect(store.get('a')).toMatchObject({ content: 'Dear diary today', base_content: 'Dear diary', base_title: 'a', dirty: true });
    put.mockImplementationOnce(async (p) => ({ ...p, content: 'Dear diary today\nfrom the phone', updated_at: later }));
    await sync();
    expect(put.mock.calls[1][0]).toMatchObject({ content: 'Dear diary today', base_content: 'Dear diary' });
    expect(put.mock.calls[1][0]).not.toHaveProperty('sent_hashes', expect.anything());
    expect(store.get('a')).toMatchObject({ content: 'Dear diary today\nfrom the phone', base_content: 'Dear diary today\nfrom the phone', dirty: false });
  });

  it('after a new note was edited while it was first saved', async () => {
    store.set('n', note('n', { content: 'one', base_title: undefined, base_content: undefined }));
    put.mockImplementationOnce(async (p) => {
      edit('n', 'one two');
      return { ...p };
    });
    await sync();
    expect(store.get('n')).toMatchObject({ content: 'one two', base_content: 'one', base_title: 'n', dirty: true });
  });

  it('after an answer that never came: names what was sent, so the server knows its own text', async () => {
    store.set('a', note('a', { content: 'Dear diary', base_content: 'Dear' }));
    put.mockRejectedValueOnce(new ApiError('No connection', 0));
    await sync();
    edit('a', 'Dear diary today');
    put.mockImplementation(async (p) => ({ ...p, sent_hashes: undefined }));
    await sync();
    const sent = put.mock.calls[1][0];
    expect(sent.base_content).toBe('Dear');
    expect(sent.sent_hashes).toEqual([createHash('sha256').update('Dear diary').digest('hex')]);
    expect(store.get('a').sent_hashes).toBeUndefined();
  });

  it('a late answer does not move the base back when another tab went on meanwhile', async () => {
    store.set('a', note('a', { content: 'one two', base_content: 'one' }));
    put.mockImplementationOnce(async (p) => {
      // The other tab sent the same edit, got its answer, and sent the next one too.
      store.set('a', note('a', { content: 'one two three', base_content: 'one two three', updated_at: later, dirty: false }));
      return { ...p };
    });
    await sync();
    expect(store.get('a')).toMatchObject({ content: 'one two three', base_content: 'one two three', dirty: false });
  });

  it('deleting a note for good while it is being saved is not undone by the answer', async () => {
    store.set('a', note('a', { content: 'one two', base_content: 'one' }));
    put.mockImplementationOnce(async (p) => {
      store.set('a', { ...store.get('a'), purge: true });
      return { ...p };
    });
    await sync();
    expect(store.get('a')).toMatchObject({ purge: true, dirty: true });
  });

  it('syncs where the browser gives no crypto.subtle (a server without HTTPS)', async () => {
    vi.stubGlobal('crypto', { randomUUID: () => 'x' });
    store.set('a', note('a', { content: 'one two', base_content: 'one' }));
    put.mockImplementationOnce(async (p) => ({ ...p }));
    await sync();
    vi.unstubAllGlobals();
    expect(store.get('a')).toMatchObject({ content: 'one two', dirty: false });
  });

  it('keeps what was typed when the server refuses an edit', async () => {
    store.set('a', note('a'));
    put.mockImplementationOnce(async () => {
      edit('a', 'newer words');
      throw new ApiError('Note is too large', 413);
    });
    await sync();
    expect(store.get('a')).toMatchObject({ content: 'newer words', dirty: true, sync_error: 'Note is too large' });
  });

  it('puts words typed during the last save into the copy of a note you lost', async () => {
    store.set('s', note('s', { permission: 'edit' }));
    put.mockImplementation(async (p) => {
      if (p.id !== 's') return { ...p };
      edit('s', 'newer words');
      throw new ApiError('Note not found', 404);
    });
    await sync();
    expect([...store.values()].map((n) => n.content)).toEqual(['newer words']);
  });
});

describe('server changes', () => {
  const now = '2026-12-13T00:00:00Z';
  const listen = async () => {
    const heard = vi.fn();
    const off = onServerChanges(heard);
    await sync();
    off();
    return heard.mock.calls.flatMap(([list]) => list.map((c) => `${c.id} ${c.type}`));
  };

  it('says what is new, changed or gone since the last sync', async () => {
    meta.set('since', now).set('trashBackfilled', true);
    for (const id of ['same', 'edited', 'labelled', 'trashed', 'purged', 'taken-out', 'still-in-trash']) store.set(id, note(id, { dirty: false, tags: [], deleted: /out|still/.test(id) }));
    remote = [
      note('same', { tags: [] }),
      note('edited', { tags: [], updated_at: now }),
      note('labelled', { tags: ['x'] }),
      note('trashed', { deleted: true, updated_at: now }),
      note('purged', { purged: true }),
      note('taken-out', { deleted: false }),
      note('still-in-trash', { deleted: true, updated_at: now }),
      note('new'),
      note('gone-before-we-saw-it', { deleted: true }),
    ];
    expect(await listen()).toEqual(['edited updated', 'labelled updated', 'trashed deleted', 'purged deleted', 'taken-out created', 'new created']);
  });

  it("includes this device's own edits, once the server has them", async () => {
    meta.set('since', now).set('trashBackfilled', true);
    store.set('mine', note('mine'));
    store.set('fresh', note('fresh', { base_title: undefined, base_content: undefined }));
    put.mockImplementation(async (p) => ({ ...p, permission: 'owner' }));
    remote = [note('mine', { dirty: false }), note('fresh', { dirty: false })];
    expect(await listen()).toEqual(['mine updated', 'fresh created']);
    remote = [note('mine', { dirty: false, tags: [] })]; // the same version again
    expect(await listen()).toEqual([]);
  });

  it('stays quiet for the first download', async () => {
    remote = [note('a'), note('b')];
    expect(await listen()).toEqual([]);
    expect(store.size).toBe(2);
  });
});
