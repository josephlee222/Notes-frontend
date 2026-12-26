// Labels on several devices of one person: the preferences (pins, colours, order, labels without a note), each device
// with its own storage and a server that keeps them as Notes-backend does, and what a change of a label does to all of
// it.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from './api';

vi.stubGlobal('document', { addEventListener: () => {}, visibilityState: 'visible' });
vi.stubGlobal('window', { addEventListener: () => {}, dispatchEvent: () => {} });
let disk; // of the device in use
vi.stubGlobal('localStorage', { getItem: (k) => disk.get(k) ?? null, setItem: (k, v) => disk.set(k, v), removeItem: (k) => disk.delete(k) });

const plain = (o) => (o === undefined ? o : JSON.parse(JSON.stringify(o)));
let server; // the preferences there
let offline;
let requests;
let during; // runs while a request is under way
let otherAccount; // another window signed in as someone else
const answer = async (method, body, give) => {
  requests.push([method, plain(body)]);
  await during?.(method);
  if (offline) throw new ApiError('Network unavailable', 0);
  return plain(give());
};
const old = () => delete server.extra; // a server from before Dec 2026
const keep = (body) => {
  const { extra, base, ...rest } = body; // eslint-disable-line no-unused-vars
  server = { ...rest, colors: Object.fromEntries(Object.entries(rest.colors).toSorted()), ...('extra' in server ? { extra: extra || server.extra } : {}) };
  return server;
};

async function device(stored = {}, notes = []) {
  vi.resetModules();
  const own = new Map(Object.entries(stored).map(([k, v]) => [k, JSON.stringify(v)]));
  disk = own;
  const rows = new Map(notes.map((tags, i) => [`n${i}`, { id: `n${i}`, title: `n${i}`, content: 'x', tags, created_at: '1', updated_at: '2', permission: 'owner' }]));
  const signOut = [];
  vi.doMock('./db', () => ({
    onExternalChange: () => {},
    derived: async (_, fn) => fn([...rows.values()]),
    derivedNow: (_, fn) => fn([...rows.values()]),
    getDirtyNotes: async () => [...rows.values()].filter((n) => n.dirty),
    changeNotes: async (ids, fn) => ids.forEach((id) => rows.set(id, fn(rows.get(id)) || rows.get(id))),
  }));
  vi.doMock('./sync', () => ({ emitNotesChanged: () => {}, scheduleSync: () => {}, refusedNote: (e) => e.status >= 400 && e.status <= 500 }));
  vi.doMock('./backstack', () => ({}));
  vi.doMock('./session', () => ({ accountChanged: () => otherAccount, onSignOut: (_, fn) => signOut.push(fn) }));
  vi.doMock('./api', () => ({
    ApiError,
    // (Labels without a note are only told to an app that asks for them.)
    api: (path, { method = 'GET', body } = {}) => answer(method, body, () => (body ? keep(body) : { ...server, ...(path.endsWith('?extra=1') ? {} : { extra: undefined }) })),
    Api: { labelMoved: (body) => answer('moved', body, () => ({ notebooks: 1, apps: 0, undo: body.undo ? null : { notebooks: [{ id: 1, label: body.from }], apps: [] } })) },
  }));
  const [labels, changes, moves, now] = await Promise.all([import('./labels'), import('./labelChanges'), import('./labelMoves'), import('./labelNow')]);
  // What it does, it does with its own storage.
  const here = (fns) => Object.fromEntries(Object.entries(fns).map(([k, f]) => [k, typeof f === 'function' ? (...a) => ((disk = own), f(...a)) : f]));
  return {
    ...here({ ...labels, ...changes, ...moves, ...now }),
    rows,
    tags: () => [...rows.values()].map((n) => n.tags),
    synced: () => rows.forEach((n, id) => rows.set(id, { ...n, dirty: false, base_settings: undefined })),
    signOut: async () => {
      disk = own;
      for (const fn of signOut) await fn();
    },
    stored: (k) => JSON.parse(own.get(k) ?? 'null'),
  };
}

beforeEach(() => {
  server = { pinned: [], colors: {}, sort: 'az', extra: [] };
  offline = false;
  requests = [];
  during = null;
  otherAccount = false;
});
const all = (d) => plain(d.getLabelPrefs());

describe('label preferences on two devices', () => {
  it('changed on both, everything stays', async () => {
    server = { pinned: ['Work', 'Home'], colors: { work: 'red', home: 'blue' }, sort: 'az', extra: ['Later'] };
    const [phone, laptop] = [await device(), await device()];
    await phone.syncLabelPrefs();
    await laptop.syncLabelPrefs();
    phone.setLabelPrefs({ pinned: ['Work', 'Home', 'Phone'], colors: { work: 'red', home: 'green' }, extra: ['Later', 'New'] });
    laptop.setLabelPrefs({ pinned: ['Home'], colors: { home: 'blue', laptop: 'teal' }, sort: 'used', extra: [] });
    await phone.syncLabelPrefs();
    await laptop.syncLabelPrefs();
    await phone.syncLabelPrefs();
    const both = { pinned: ['Home', 'Phone'], colors: { home: 'green', laptop: 'teal' }, sort: 'used', extra: ['New'] };
    for (const now of [server, all(phone), all(laptop)]) expect(now).toEqual(both);
    requests = [];
    await phone.syncLabelPrefs();
    expect(requests.map(([m]) => m)).toEqual(['GET']); // nothing to send
  });

  it('changed offline wait, and go up when the app is back', async () => {
    const phone = await device();
    offline = true;
    phone.setLabelPrefs({ extra: ['Trip'] });
    await phone.syncLabelPrefs();
    const again = await device({ 'notes.labelPrefs': phone.stored('notes.labelPrefs') }); // the app opened anew
    expect(all(again).extra).toEqual(['Trip']);
    offline = false;
    server.pinned = ['Work'];
    await again.syncLabelPrefs();
    expect(server).toMatchObject({ pinned: ['Work'], extra: ['Trip'] });
  });

  it('changed while an answer is on its way stay, and go up next', async () => {
    const phone = await device();
    during = (method) => {
      if (method !== 'PUT') return;
      during = null;
      phone.setLabelPrefs({ extra: ['One', 'Two'] });
    };
    phone.setLabelPrefs({ extra: ['One'] });
    await phone.syncLabelPrefs();
    expect([server.extra, all(phone).extra]).toEqual([['One'], ['One', 'Two']]);
    await phone.syncLabelPrefs();
    expect(server.extra).toEqual(['One', 'Two']);
  });

  it("that an earlier version kept: this browser's own list of labels goes to the account, once", async () => {
    server = { pinned: ['Work', 'Other'], colors: {}, sort: 'az', extra: ['There'] };
    const phone = await device({ 'notes.labelPrefs': { pinned: ['Work'], colors: {}, sort: 'az' }, 'notes.extraLabels': ['Here', 'there'] });
    expect(all(phone).extra).toEqual(['Here', 'there']);
    await phone.syncLabelPrefs();
    expect(server).toMatchObject({ pinned: ['Work', 'Other'], extra: ['there', 'Here'] });
    expect(phone.stored('notes.extraLabels')).toBe(null);
    server.extra = ['There']; // deleted on another device
    await phone.syncLabelPrefs();
    expect(all(phone).extra).toEqual(['There']);
  });

  it('that an earlier version had not sent yet are sent', async () => {
    server = { pinned: ['Other'], colors: {}, sort: 'az', extra: [] };
    const phone = await device({ 'notes.labelPrefs': { pinned: ['Work'], colors: { work: 'red' }, sort: 'az' }, 'notes.labelPrefs.dirty': 1 });
    await phone.syncLabelPrefs();
    expect(server).toMatchObject({ pinned: ['Other', 'Work'], colors: { work: 'red' } });
  });

  it('with a server that knows nothing of labels without a note: this device keeps them', async () => {
    old();
    const phone = await device({ 'notes.extraLabels': ['Mine'] });
    phone.setLabelPrefs({ pinned: ['Work'] });
    await phone.syncLabelPrefs();
    await phone.syncLabelPrefs();
    expect([server, all(phone)]).toEqual([{ pinned: ['Work'], colors: {}, sort: 'az' }, { pinned: ['Work'], colors: {}, sort: 'az', extra: ['Mine'] }]);
    server.extra = []; // it was updated
    await phone.syncLabelPrefs();
    expect(server.extra).toEqual(['Mine']);
  });

  it('are gone from the device at sign-out, sent first', async () => {
    const phone = await device();
    phone.setLabelPrefs({ extra: ['Last'] });
    await phone.signOut();
    expect([server.extra, all(phone).extra]).toEqual([['Last'], []]);
  });

  it('never go to the account that another window signed in to', async () => {
    const phone = await device({}, [['Work']]);
    phone.setLabelPrefs({ extra: ['Mine'] });
    await phone.renameLabel('Work', 'Job');
    phone.synced();
    otherAccount = true;
    await phone.syncLabelPrefs();
    await phone.sendMoves();
    await phone.signOut();
    expect(requests).toEqual([]);
  });
});

describe('the tree of labels', () => {
  const note = (id, tags, more) => ({ id, title: id, tags, updated_at: '2', created_at: '1', ...more });
  it('counts what opening a label lists, without archived notes and new empty ones', async () => {
    const { buildLabelTree } = await device();
    const notes = [note('a', ['Work', 'Work/Clients']), note('b', ['work/clients'], { archived: true }), { ...note('c', ['Work']), title: '', updated_at: '1' }];
    const { byKey } = buildLabelTree(notes, ['Work/Empty']);
    const counts = (key) => [byKey.get(key).total, byKey.get(key).own, byKey.get(key).ids.size];
    expect([counts('work'), counts('work/clients'), counts('work/empty')]).toEqual([[1, 2, 3], [1, 2, 2], [0, 0, 0]]);
    // The search filter counts what the search finds.
    expect(buildLabelTree(notes, [], (n) => n.archived).byKey.get('work').total).toBe(1);
  });
});

describe('a label that is renamed, merged, moved or deleted', () => {
  const start = async () => {
    const d = await device({}, [['Work', 'Work/Clients'], ['Alpha'], ['Work/Clients', 'Alpha/Clients']]);
    d.setLabelPrefs({ pinned: ['Alpha', 'Work', 'Work/Clients'], colors: { work: 'red', 'work/clients': 'green', alpha: 'blue', job: 'pink' }, extra: ['Work/Empty', 'Zed'] });
    d.setLabelList(d.OPEN, ['work', 'zed']);
    d.setLabelList(d.RECENT, ['work/clients', 'alpha']);
    d.setLabelList(d.HIDDEN, ['Work/Clients']);
    return d;
  };
  const state = (d) => plain([d.tags().map((l) => l.toSorted()), all(d), [d.OPEN, d.RECENT, d.HIDDEN].map(d.getLabelList)]);

  it('takes its pins, colours, empty labels and what the device remembers along, and Undo puts all of it back', async () => {
    const d = await start();
    const was = state(d);
    const { undo } = await d.renameLabel('Work', 'Job');
    expect(state(d)).toEqual([
      [['Job', 'Job/Clients'], ['Alpha'], ['Alpha/Clients', 'Job/Clients']],
      // (Job's colour, from a label that isn't there any more, doesn't come back.)
      { pinned: ['Alpha', 'Job', 'Job/Clients'], colors: { alpha: 'blue', job: 'red', 'job/clients': 'green' }, sort: 'az', extra: ['Job/Empty', 'Zed'] },
      [['job', 'zed'], ['job/clients', 'alpha'], ['Job/Clients']],
    ]);
    await undo();
    expect(state(d)).toEqual(was);
  });

  it('joined to another keeps the colours that one has, also nested ones, and leaves its tasks showing', async () => {
    const d = await start();
    const was = state(d);
    const { undo } = await d.renameLabel('Work', 'Alpha');
    expect(state(d)).toEqual([
      [['Alpha', 'Alpha/Clients'], ['Alpha'], ['Alpha/Clients']],
      { pinned: ['Alpha', 'Alpha/Clients'], colors: { alpha: 'blue', job: 'pink' }, sort: 'az', extra: ['Alpha/Empty', 'Zed'] },
      [['alpha', 'zed'], ['alpha/clients', 'alpha'], []],
    ]);
    await undo();
    expect(state(d)).toEqual(was);
  });

  it('Undo leaves what was changed since', async () => {
    const d = await start();
    const { undo } = await d.renameLabel('Work', 'Job');
    d.togglePin('Zed');
    d.setLabelColor('Alpha', 'grey');
    await undo();
    expect(all(d)).toMatchObject({ pinned: ['Alpha', 'Zed', 'Work', 'Work/Clients'], colors: { alpha: 'grey', work: 'red' } });
  });

  it('deleted goes alone: what is nested under it stays', async () => {
    const d = await start();
    const was = state(d);
    const { undo } = await d.deleteLabel('work');
    expect(state(d)).toEqual([
      [['Work/Clients'], ['Alpha'], ['Alpha/Clients', 'Work/Clients']],
      { pinned: ['Alpha', 'Work/Clients'], colors: { alpha: 'blue', job: 'pink', 'work/clients': 'green' }, sort: 'az', extra: ['Work/Empty', 'Zed'] },
      [['work', 'zed'], ['work/clients', 'alpha'], ['Work/Clients']],
    ]);
    await undo();
    expect(state(d)).toEqual(was);
  });

  it('without a note, in another case, under itself, or with a letter that is longer in lower case', async () => {
    const d = await device({}, [['İş/Yeni', 'x']]);
    d.setLabelPrefs({ extra: ['Zed'] });
    const { undo } = await d.renameLabel('Zed', 'zed/Old');
    expect(all(d).extra).toEqual(['zed/Old']);
    await undo();
    await d.renameLabel('Zed', 'ZED');
    expect(all(d).extra).toEqual(['ZED']);
    await d.renameLabel('İş', 'Job');
    expect(d.tags()).toEqual([['Job/Yeni', 'x']]);
    expect(await d.renameLabel('Job', 'x'.repeat(251))).toBe(false);
    expect(await d.renameLabel('ZED', 'x'.repeat(255))).toBeTruthy();
  });
});

describe('telling the server what became of a label', () => {
  const told = () => requests.filter(([m]) => m === 'moved').map(([, body]) => body);
  const rename = { from: 'Work', to: 'Job', notebooks: true, apps: true };

  it('waits for the notes with it, keeps the order, and tells each once', async () => {
    const d = await device({}, [['Work']]);
    await d.renameLabel('Work', 'Job');
    await d.renameLabel('Job', 'Post');
    await d.sendMoves();
    expect(told()).toEqual([]);
    offline = true;
    d.synced();
    await d.sendMoves();
    offline = false;
    requests = [];
    await Promise.all([d.sendMoves(), d.sendMoves()]);
    expect(told()).toEqual([rename, { ...rename, from: 'Job', to: 'Post' }]);
    expect(d.stored(d.MOVES)).toBe(null);
  });

  it('that was undone before it was told is not told', async () => {
    const d = await device({}, [['Work']]);
    const { undo } = await d.renameLabel('Work', 'Job');
    await undo();
    d.synced();
    await d.sendMoves();
    expect([told(), d.tags()]).toEqual([[], [['Work']]]);
  });

  it.each([['after', false], ['while', true]])('that is undone %s it is told is taken back there', async (_, meanwhile) => {
    const d = await device({}, [['Work']]);
    const { undo } = await d.renameLabel('Work', 'Job');
    d.synced();
    let undone;
    if (meanwhile) during = () => void ((during = null), (undone = undo()));
    await d.sendMoves();
    await (undone || undo());
    await new Promise((r) => setTimeout(r));
    d.synced();
    await d.sendMoves();
    expect(told()).toEqual([rename, { undo: { notebooks: [{ id: 1, label: 'Work' }], apps: [] } }]);
  });

  it('goes on after one the server refuses, and not after one it stumbles over', async () => {
    const d = await device({}, [['Work']]);
    await d.renameLabel('Work', 'Job');
    await d.renameLabel('Job', 'Post');
    d.synced();
    let status = 500;
    during = () => {
      if (status) throw new ApiError('No', status);
    };
    await d.sendMoves();
    expect(told()).toHaveLength(1);
    status = 404;
    await d.sendMoves();
    expect([told().length, d.waiting()]).toEqual([3, []]);
  });

  it('is up to the window it was done in, for a minute', async () => {
    const entry = { id: 'x', at: Date.now(), body: rename };
    const other = await device({ 'notes.labelMoves': [entry] });
    await other.sendMoves();
    expect(told()).toEqual([]);
    const later = await device({ 'notes.labelMoves': [{ ...entry, at: Date.now() - 61_000 }] });
    await later.sendMoves();
    expect(told()).toEqual([rename]);
  });

  it('is done before signing out, also when it was done in another window a moment ago', async () => {
    const d = await device({ 'notes.labelMoves': [{ id: 'x', at: Date.now(), body: { ...rename, from: 'Old', to: 'Work' } }] }, [['Work']]);
    await d.renameLabel('Work', 'Job');
    d.synced();
    await d.signOut();
    expect(told()).toEqual([{ ...rename, from: 'Old', to: 'Work' }, rename]);
  });
});

describe('the address of a page about a label', () => {
  // A page in the history: opened now, or from before a reload. show() is what useLabelAddress does.
  const pages = (d) => {
    let keys = 0;
    return (label, fromBefore) => {
      const page = { label, key: `p${keys++}` };
      if (!fromBefore) d.upToDate(page.key);
      page.show = () => {
        const now = d.labelOn(page.key, page.label);
        if (now !== page.label) Object.assign(page, { label: now, key: `p${keys++}` });
        d.upToDate(page.key);
        return page.label;
      };
      return page;
    };
  };

  it('follows the label, also when Back brings the page up later, and when it is from before a reload', async () => {
    const d = await device({}, [['Work/Clients'], ['Other']]);
    const open = pages(d);
    const [here, back, before] = [open('Work'), open('Work/Clients'), open('Work', true)];
    await d.renameLabel('Work', 'Job');
    expect(here.show()).toBe('Job');
    const { undo } = await d.renameLabel('Job', 'Post');
    expect([here.show(), back.show(), before.show()]).toEqual(['Post', 'Post/Clients', 'Post']);
    await undo();
    expect([here.show(), back.show()]).toEqual(['Job', 'Job/Clients']);
  });

  it('goes through a change once: a label that was put under itself, and loses its last note, is nothing', async () => {
    const d = await device({}, [['Work'], ['Other']]);
    const open = pages(d);
    await d.renameLabel('Work', 'Work/Old');
    const here = open('Work/Old');
    d.rows.set('n0', { ...d.rows.get('n0'), tags: [] }); // taken off, on another device
    expect(here.show()).toBe('Work/Old');
    await d.renameLabel('Other', 'Other/Old');
    const other = open('Other/Old');
    await d.renameLabel('Other/Old', 'Archive/Old');
    expect([other.show(), other.show()]).toEqual(['Archive/Old', 'Archive/Old']);
    await d.deleteLabel('Archive/Old');
    expect(other.show()).toBe(null);
  });

  it('of a name that was used again goes home when that is deleted, not to the label that had it before', async () => {
    const d = await device({}, [['Trip']]);
    const open = pages(d);
    await d.renameLabel('Trip', 'Old');
    d.setLabelPrefs({ extra: ['Trip'] });
    const here = open('Trip');
    expect(here.show()).toBe('Trip');
    await d.deleteLabel('Trip');
    expect(here.show()).toBe(null);
  });
});
