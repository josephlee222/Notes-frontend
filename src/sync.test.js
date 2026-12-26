// Sync keeps going when the server refuses one note, and the API retries gateway errors once.
import { beforeEach, describe, expect, it, vi } from 'vitest';

const store = new Map();
const meta = new Map();
vi.mock('./db', () => ({
  onExternalChange: () => {},
  getDirtyNotes: async () => [...store.values()].filter((n) => n.dirty),
  getNote: async (id) => store.get(id),
  putNote: async (n) => store.set(n.id, n),
  deleteNoteLocal: async (id) => store.delete(id),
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
