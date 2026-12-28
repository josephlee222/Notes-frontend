// Sync keeps going when the server refuses one note, and the API retries gateway errors once.
import { createHash } from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const store = new Map();
const meta = new Map();
const changeNotes = (ids, fn) =>
  ids.map((id) => {
    const next = fn(store.get(id));
    if (next === null) store.delete(id);
    else if (next) store.set(id, next);
    return store.get(id);
  });
vi.mock('./db', () => ({
  onExternalChange: () => {},
  getDirtyNotes: async () => [...store.values()].filter((n) => n.dirty),
  getNote: async (id) => store.get(id),
  putNote: async (n) => store.set(n.id, n),
  deleteNoteLocal: async (id) => store.delete(id),
  changeNote: async (id, fn) => changeNotes([id], fn)[0],
  changeNotes: async (ids, fn) => changeNotes(ids, fn),
  storeRemoteNotes: async (notes, prep) => notes.forEach((n) => !store.get(n.id)?.dirty && store.set(n.id, prep(n))),
  getMeta: async (k) => meta.get(k),
  setMeta: async (k, v) => meta.set(k, v),
}));
const live = { covers: false, unsent: false }; // a live session of every note
vi.mock('./liveSessions', () => ({ liveCovers: () => live.covers, liveUnsent: () => live.covers && live.unsent }));
vi.mock('./lock', () => ({}));
let otherAccount = false;
vi.mock('./session', () => ({ accountChanged: () => otherAccount, onSignOut: () => {}, sessionEpoch: () => 0, signingOut: () => false, sessionSignal: () => new AbortController().signal }));

const put = vi.fn();
const mine = vi.fn();
const get = vi.fn();
const purge = vi.fn();
let remote = [];
vi.mock('./api', async (orig) => ({
  ...(await orig()),
  getToken: () => 't',
  Api: { putNote: (n) => put(n), patchMine: (id, b) => mine(id, b), getNote: (id) => get(id), purgeNote: (id) => purge(id), listNotes: async () => ({ notes: remote, server_time: '2026-12-12T00:00:00Z' }) },
}));

const { copyOf, keepCopy, newNote, sync, subscribeSync, onServerChanges, onWrittenInTrash } = await import('./sync');
const { ApiError } = await import('./api');

const note = (id, extra = {}) => ({ id, title: id, content: 'text', base_title: id, base_content: 'text', updated_at: '2026-12-12T00:00:00Z', dirty: true, ...extra });
let status;
subscribeSync((s) => (status = s.status));

beforeEach(() => {
  store.clear();
  meta.clear();
  put.mockReset();
  purge.mockReset().mockResolvedValue(undefined);
  get.mockReset().mockRejectedValue(new Error('404'));
  otherAccount = false;
  Object.assign(live, { covers: false, unsent: false });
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
    expect(mine).toHaveBeenCalledWith('v', { pinned: false, archived: true, color: null, tags: [], reminder_at: null, reminder_repeat: null });
    expect(store.get('v')).toMatchObject({ archived: true, dirty: false });
  });

  it('shows a note that was made view-only as it is now, and keeps what was typed in a copy', async () => {
    store.set('s', note('s', { permission: 'edit', content: 'my new words' }));
    put.mockImplementation(async (p) => {
      if (p.id === 's') throw new ApiError('You only have view access', 403);
      return { ...p };
    });
    get.mockResolvedValue(note('s', { permission: 'view', content: 'theirs', dirty: undefined }));
    await sync();
    expect(store.get('s')).toMatchObject({ permission: 'view', content: 'theirs', base_content: 'theirs', dirty: false });
    expect(store.get(copyOf('s'))).toMatchObject({ title: 's (unsaved copy)', content: 'my new words' });
    // The open editor had more: it goes in the same copy.
    await keepCopy({ id: 's' }, { title: 's', content: 'my new words and more' });
    expect(store.size).toBe(2);
    expect(store.get(copyOf('s'))).toMatchObject({ content: 'my new words and more', dirty: true });
  });

  it('keeps what was typed in a note that was deleted forever meanwhile', async () => {
    store.set('a', note('a', { permission: 'owner', content: 'more words' }));
    store.set('b', note('b', { permission: 'owner', pinned: true }));
    put.mockImplementation(async (p) => ({ ...p, title: '', content: '', deleted: true, purged: !p.title.includes('copy') }));
    await sync();
    expect(store.has('a') || store.has('b')).toBe(false);
    expect([...store.values()].map((n) => n.content)).toEqual(['more words']);
  });

  it('keeps what was typed in a shared note that its owner put in Trash meanwhile', async () => {
    store.set('s', note('s', { permission: 'edit', content: 'mine, edited', base_content: 'mine', base_title: 'T' }));
    put.mockImplementation(async (p) => (p.id === 's' ? { ...p, permission: 'edit', deleted: true } : p));
    await sync();
    expect([...store.values()].filter((n) => !n.deleted)).toEqual([expect.objectContaining({ content: 'mine, edited' })]);
  });

  it('and makes one copy, also of what was typed while that was found out', async () => {
    store.set('t', note('t', { permission: 'edit', content: 'my new words', base_content: 'text' }));
    put.mockImplementation(async (p) => {
      if (p.id === 't' && store.get('t').content === 'my new words') store.set('t', { ...store.get('t'), content: 'my new words and more', updated_at: '2026-12-12T00:00:09Z' });
      return p.id === 't' ? note('t', { permission: 'edit', deleted: true, dirty: undefined }) : { ...p };
    });
    await sync();
    await sync();
    expect([...store.values()].filter((n) => n.id !== 't').map((n) => n.content)).toEqual(['my new words and more']);
    expect(store.get('t')).toMatchObject({ deleted: true, dirty: false });
  });

  it('and makes one copy when live editing carried the text and ends at the same moment', async () => {
    store.set('s', note('s', { permission: 'edit', content: 'text, typed live' }));
    live.covers = true;
    put.mockImplementation(async (p) => {
      live.covers = false;
      return p.id === 's' ? note('s', { permission: 'edit', deleted: true, updated_at: '2026-12-12T00:00:08Z', dirty: undefined }) : { ...p, permission: 'owner' };
    });
    for (let i = 0; i < 3; i++) await sync();
    expect([...store.values()].filter((n) => n.id !== 's').map((n) => n.content)).toEqual(['text, typed live']);
    expect(store.get('s')).toMatchObject({ deleted: true, dirty: false });
  });

  it('makes no copy of a note that was only emptied', async () => {
    store.set('s', note('s', { permission: 'edit', title: '', content: '' }));
    put.mockRejectedValue(new ApiError('Note not found', 404));
    await sync();
    expect(store.size).toBe(0);
  });

  it('goes on after a note the server stumbles over', async () => {
    store.set('a', note('a'));
    store.set('b', note('b'));
    put.mockImplementation(async (p) => {
      if (p.id === 'a') throw new ApiError('Request failed (500)', 500);
      return { ...p };
    });
    await sync();
    expect(store.get('b').dirty).toBe(false);
    expect(store.get('a')).toMatchObject({ dirty: true, content: 'text' });
    expect(store.get('a').sync_error).toBeTruthy();
    expect(meta.get('since')).toBe('2026-12-12T00:00:00Z');
  });

  it('stops while the server is down and tries again later', async () => {
    store.set('a', note('a'));
    store.set('b', note('b'));
    put.mockRejectedValue(new ApiError('Request failed (503)', 503));
    await sync();
    expect(put).toHaveBeenCalledTimes(1);
    expect(store.get('a').sync_error).toBeUndefined();
    expect(status).toBe('error');
  });

  it('sends nothing once another window signed in as someone else', async () => {
    store.set('a', note('a'));
    otherAccount = true;
    await sync();
    expect(put).not.toHaveBeenCalled();
    expect(store.get('a').dirty).toBe(true);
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

  it('after the first save of a new note got no answer: what the server may have of it', async () => {
    store.set('n', newNote({ id: 'n', title: 'Packing', content: 'Passport' }));
    put.mockRejectedValueOnce(new ApiError('Offline', 0));
    await sync();
    edit('n', 'Passport\nCharger');
    put.mockImplementationOnce(async (p) => ({ ...p }));
    await sync();
    const hash = createHash('sha256').update('Passport').digest('hex');
    expect(put.mock.calls[1][0]).toMatchObject({ content: 'Passport\nCharger', base_content: '', base_title: '', sent_hashes: [hash] });
  });

  it('goes up from a device that is full, with those of the other notes', async () => {
    store.set('a', note('a', { content: 'one' })).set('b', note('b', { content: 'two' }));
    put.mockImplementation(async (p) => ({ ...p }));
    const full = vi.spyOn(store, 'set').mockImplementation(() => {
      throw new DOMException('no room', 'QuotaExceededError');
    });
    await sync();
    full.mockRestore();
    expect(put.mock.calls.map(([p]) => p.content)).toEqual(['one', 'two']);
    expect(status).toBe('error');
    expect(store.get('a').dirty).toBe(true);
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

  it('asks the server to delete a note only if it may have got it', async () => {
    const empty = newNote({ id: 'a' });
    store.set('a', { ...empty, purge: true });
    await sync();
    expect(purge).not.toHaveBeenCalled();
    expect(store.has('a')).toBe(false);
    // Left empty while it was on its way.
    store.set('a', empty);
    put.mockImplementationOnce(async (p) => {
      store.set('a', { ...store.get('a'), purge: true });
      return { ...p, permission: 'owner' };
    });
    await sync();
    await sync();
    expect(purge).toHaveBeenCalledWith('a');
    // Sent, and the answer got lost.
    purge.mockClear();
    store.set('a', empty);
    put.mockRejectedValueOnce(new ApiError('Failed to fetch', 0));
    await sync();
    store.set('a', { ...store.get('a'), purge: true });
    await sync();
    expect(purge).toHaveBeenCalledWith('a');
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

describe('a note whose text a live session sends', () => {
  const answer = { content: 'text and theirs', updated_at: '2026-12-12T00:00:05Z' };
  const pushed = async (n, during = () => {}) => {
    store.set('a', note('a', n));
    live.covers = true;
    put.mockImplementationOnce(async (p) => {
      during();
      return { ...note('a', { dirty: undefined }), ...p, ...answer };
    });
    await sync();
    expect(put.mock.calls[0][0]).not.toHaveProperty('content');
    return store.get('a');
  };

  it("takes the server's text once the server has everything typed here", async () => {
    expect(await pushed({ pinned: true })).toMatchObject({ content: 'text and theirs', base_content: 'text and theirs', pinned: true, dirty: false });
  });

  it('keeps words the session has not sent, and their base, until it has', async () => {
    live.unsent = true;
    expect(await pushed({ content: 'text and mine', pinned: true })).toMatchObject({ content: 'text and mine', base_content: 'text', pinned: true, dirty: true });
  });

  it('sends them itself if the session ended before it could', async () => {
    live.unsent = true;
    expect(await pushed({ content: 'text and mine' }, () => (live.covers = false))).toMatchObject({ content: 'text and mine', base_content: 'text', dirty: true });
    put.mockImplementationOnce(async (p) => ({ ...p, content: 'text and theirs and mine' }));
    await sync();
    expect(put.mock.calls[1][0]).toMatchObject({ content: 'text and mine', base_content: 'text' });
    expect(store.get('a')).toMatchObject({ content: 'text and theirs and mine', dirty: false });
  });
});

describe('a note that was put in Trash on another device', () => {
  // As the server has it: words that go in while it is there move both times to now.
  const inTrash = (wentIn) => ({ deleted: true, deleted_at: '2026-12-12T09:00:00Z', edited_at: wentIn ? '2026-12-12T09:00:00Z' : '2026-12-12T00:00:00Z' });

  it('says so when words written here went into it, and only then', async () => {
    const told = vi.fn();
    const stop = onWrittenInTrash(told);
    store.set('a', note('a', { content: 'text and two new pages' }));
    store.set('locked', note('locked', { title: '', content: '', base_title: undefined, base_content: undefined, base_encrypted: 'E1', encrypted: 'E2' }));
    store.set('pinned', note('pinned', { pinned: true }));
    store.set('binned', note('binned', { content: 'text and more', deleted: true })); // put there here
    store.set('read', note('read', { content: 'text and more' })); // sent before without an answer, then put there with it
    store.set('sealed', note('sealed', { title: '', content: '', encrypted: 'E1' })); // only locked here
    store.set('b', note('b', { content: 'text and more' }));
    put.mockImplementation(async (p) => ({ ...p, permission: 'owner', ...(p.id !== 'b' && inTrash(!['read', 'sealed'].includes(p.id))) }));
    await sync();
    expect(told.mock.calls.map(([notes]) => notes.map((n) => n.id))).toEqual([['a', 'locked']]);
    expect(store.get('a')).toMatchObject({ content: 'text and two new pages', deleted: true, dirty: false });
    await sync();
    expect(told).toHaveBeenCalledTimes(1);
    stop();
  });

  it('says so too when the server went away before the sync was done', async () => {
    const told = vi.fn();
    const stop = onWrittenInTrash(told);
    store.set('a', note('a', { content: 'text and two new pages' }));
    store.set('b', note('b', { content: 'text and more' }));
    put.mockImplementation(async (p) => {
      if (p.id === 'b') throw new ApiError('gone', 0);
      return { ...p, permission: 'owner', ...inTrash(true) };
    });
    await sync();
    expect(told).toHaveBeenCalledTimes(1);
    stop();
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
    store.set('mine', note('mine', { permission: 'owner' }));
    store.set('fresh', { ...newNote({ id: 'fresh', title: 'fresh', content: 'text' }), updated_at: '2026-12-12T00:00:00Z' });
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
