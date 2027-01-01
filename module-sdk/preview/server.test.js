import { beforeAll, describe, expect, it } from 'vitest';

let call, changeNote, fillGallery, keepFor, keptBy, server, startAfresh;
const kept = {};
beforeAll(async () => {
  globalThis.localStorage = { getItem: (key) => kept[key] ?? null, setItem: (key, value) => (kept[key] = value) };
  globalThis.window = { preview: { slow: 0 } };
  ({ call, changeNote, fillGallery, keepFor, keptBy, server, startAfresh } = await import('./server.js'));
});
/** What a module gets: the answer, or the code it was refused with. */
const ask = (method, params = {}, id = 'tee') => call(id, method, params).then(({ result }) => result, (e) => e.code);

describe('the made-up server', () => {
  it('keeps what a module stores for that one alone, as JSON', async () => {
    const at = new Date(0);
    const { updated_at } = await ask('storage.set', { key: 'a', value: { at, no: undefined } });
    expect(await ask('storage.get', { key: 'a' })).toEqual({ value: { at: at.toISOString() }, updated_at });
    expect(await ask('storage.get', { key: 'a' }, 'other')).toEqual({ value: null, updated_at: null });
    // (Not changed on another device since: with the time it was read at, and with null for what wasn't there.)
    expect([await ask('storage.set', { key: 'a', value: 1, updated_at: null }), await ask('storage.set', { key: 'b', value: 1, updated_at: null })]).toEqual(['conflict', expect.objectContaining({ limit: 2 ** 20 })]);
    expect(await ask('storage.set', { key: 'c', value: 'x'.repeat(2 ** 20) })).toBe('storage_full');
    expect((await ask('storage.list')).items.map((item) => item.key)).toEqual(['a', 'b']);
  });

  it('keeps something as if it happened on another device', async () => {
    const { updated_at } = await ask('storage.set', { key: 'view', value: 1 }, 'two');
    await new Promise((done) => setTimeout(done, 2));
    keepFor('two', 'view', { sort: 'title' });
    expect(await ask('storage.set', { key: 'view', value: 2, updated_at }, 'two')).toBe('conflict');
    expect(keptBy('two')).toEqual({ view: { sort: 'title' } });
    keepFor('two', 'view');
    expect([keptBy('two'), keptBy('three')]).toEqual([{}, {}]);
  });

  it('refuses what the real one refuses', async () => {
    const wrong = [['storage.set', { key: 'a' }], ['storage.get', { key: '' }], ['notes.list', { limit: 500 }], ['notes.create', { tags: 'Work' }], ['notes.update', { id: 'sample-1' }], ['notes.updateMany', { ids: ['sample-1'], title: 'x' }]];
    for (const [method, params] of wrong) expect([method, await ask(method, params)]).toEqual([method, 'http_400']);
    const { notes } = await ask('notes.list', { limit: 200 });
    const locked = notes.find((n) => n.locked);
    const lent = notes.find((n) => n.permission === 'view');
    expect([await ask('notes.get', { id: locked.id }), await ask('notes.get', { id: 'none' }), await ask('notes.update', { id: lent.id, content: 'x' })]).toEqual(['locked', 'http_404', 'read_only']);
    expect((await ask('notes.list', { query: 'secret' })).total).toBe(0);
  });

  it('keeps what the person shares, and has what others share from its file each time', async () => {
    fillGallery([{ kind: 'deck', title: 'Birds', content: {} }]);
    server.share({ kind: 'deck', title: 'Trees', description: '', languages: [], card: {}, content: {} });
    expect((await ask('gallery.list', { sort: 'new' })).items.map((item) => item.title)).toEqual(['Trees', 'Birds']);
    expect(JSON.parse(Object.values(kept)[0]).gallery.map((item) => item.title)).toEqual(['Trees']);
    startAfresh();
    expect((await ask('gallery.list')).items.map((item) => item.title)).toEqual(['Birds']);
  });

  it('says so when a note was changed elsewhere', async () => {
    const { note } = await ask('notes.create', { title: 'Mine', tags: ['Work', 'work '] });
    expect(note).toMatchObject({ title: 'Mine', tags: ['Work'], color: null, permission: 'owner' });
    await new Promise((done) => setTimeout(done, 2));
    changeNote(note.id, { content: 'theirs' });
    expect(await ask('notes.update', { id: note.id, content: 'mine', updated_at: note.updated_at })).toBe('conflict');
    expect((await ask('notes.get', { id: note.id })).note.content).toBe('theirs');
  });
});
