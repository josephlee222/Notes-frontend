// The settings of notes (pin, archive, colour, labels, reminder, template, trash) on two devices of one person, each
// with its own copy of the app's sync and notes code, and a server that works them in as Notes-backend does.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mergeNote } from './merge';
import { ApiError } from './api';
import { mergeSettings, putSettings, SETTINGS } from './settings.fake';

vi.stubGlobal('document', { addEventListener: () => {}, visibilityState: 'visible' });
vi.stubGlobal('window', { dispatchEvent: () => {}, addEventListener: () => {} });
vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {}, removeItem: () => {} });
Object.defineProperty(globalThis.navigator, 'onLine', { value: true, configurable: true });

const T0 = Date.parse('2026-12-20T00:00:00Z');
const at = (s) => new Date(T0 + s * 1000).toISOString();
const omit = (o, keys) => Object.fromEntries(Object.entries(o).filter(([k]) => !keys.includes(k)));
const plain = (o) => JSON.parse(JSON.stringify(o));
const later = () => new Promise((r) => setTimeout(r, 3));

let server; // id -> note
let requests; // [name, body] of everything sent up
let before; // (name, body) runs when a request arrives; what it throws is the answer
let old; // the server from before it knew about any of this
const failing = (status) => {
  throw new ApiError('No', status);
};
function putNote({ base_settings, settings_at, ...p }) {
  const s = server.get(p.id);
  if (s?.purged) return s;
  const now = new Date().toISOString();
  const { base_title, base_content, ...fields } = omit(p, ['sent_hashes']);
  const given = s && !old && base_settings ? { ...omit(fields, SETTINGS), ...mergeSettings(s, { ...p, base_settings, settings_at }) } : fields;
  if (old && s && p.updated_at < s.updated_at) return s;
  const text = s && base_content !== undefined ? mergeNote({ title: base_title, content: base_content }, s, p) : {};
  server.set(p.id, { permission: 'owner', deleted_at: null, ...s, ...given, ...text, updated_at: now });
  return server.get(p.id);
}
const purge = (id) => server.set(id, { id, purged: true, deleted: true, title: '', content: '', updated_at: new Date().toISOString() }).get(id);

async function device() {
  vi.resetModules();
  const rows = new Map();
  const meta = new Map();
  let writes = 0;
  const ask = async (name, body, answer) => {
    requests.push([name, body]);
    before?.(name, body);
    const got = plain(answer());
    return got;
  };
  const changeNotes = (ids, fn) =>
    ++writes && ids.map((id) => {
      const next = fn(rows.get(id));
      if (next === null) rows.delete(id);
      else if (next) rows.set(id, next);
      return rows.get(id);
    });
  vi.doMock('./db', () => ({
    onExternalChange: () => {},
    derived: async (_, fn) => fn([...rows.values()]),
    getDirtyNotes: async () => [...rows.values()].filter((n) => n.dirty),
    getNote: async (id) => rows.get(id),
    putNote: async (n) => rows.set(n.id, n),
    deleteNoteLocal: async (id) => rows.delete(id),
    changeNote: async (id, fn) => changeNotes([id], fn)[0],
    changeNotes: async (ids, fn) => changeNotes(ids, fn),
    storeRemoteNotes: async (notes, prep) => notes.forEach((n) => !rows.get(n.id)?.dirty && (n.purged ? rows.delete(n.id) : rows.set(n.id, prep(n)))),
    getMeta: async (k) => meta.get(k),
    setMeta: async (k, v) => meta.set(k, v),
  }));
  vi.doMock('./liveSessions', () => ({ liveCovers: () => false }));
  vi.doMock('./lock', () => ({}));
  vi.doMock('./session', () => ({ accountChanged: () => false, onSignOut: () => {}, sessionEpoch: () => 0, signingOut: () => false }));
  vi.doMock('./backstack', () => ({}));
  vi.doMock('./api', () => ({
    ApiError,
    api: async () => failing(0),
    getToken: () => 't',
    Api: {
      putNote: (p) => ask('put', plain(p), () => putNote(plain(p))),
      patchMine: (id, p) => ask('mine', plain(p), () => server.set(id, { ...server.get(id), ...p }).get(id)),
      putSettings: (items) => ask('settings', plain(items), () => (old ? failing(old) : putSettings(server, plain(items), (n) => n.no))),
      purgeNote: (id) => ask('purge', id, () => purge(id)),
      purgeNotes: (ids) => ask('purges', ids, () => ({ notes: ids.filter((id) => server.has(id)).map(purge), errors: [] })),
      listNotes: async () => ({ notes: plain([...server.values()]), server_time: at(0) }),
    },
  }));
  const [{ sync }, notes, { deleteLabel, renameLabel }, { getLabelPrefs, setLabelPrefs }, { takeTurns }] = await Promise.all([import('./sync'), import('./notes'), import('./labelChanges'), import('./labels'), import('./reminderTurns')]);
  await sync();
  const goesOn = () => takeTurns([...rows.values()].map((n) => [n, n]), Date.now(), async () => true); // the reminder rings here
  return { rows, sync, goesOn, ...notes, deleteLabel, renameLabel, getLabelPrefs, setLabelPrefs, row: () => rows.get('n'), writes: () => writes, order: async () => (await notes.listNotes()).map((n) => n.id) };
}

let phone;
let laptop;
const reminder = '2027-01-02T08:00:00.000Z';
const onServer = () => server.get('n');
beforeEach(async () => {
  server = new Map([['n', { id: 'n', title: 'Doctor', content: 'Call', pinned: false, tags: ['Home'], permission: 'owner', created_at: at(0), updated_at: at(0), edited_at: at(0) }]]);
  requests = [];
  before = null;
  old = 0;
  [phone, laptop] = [await device(), await device()];
});

describe('settings changed on one device and the note on another', () => {
  it('stay when the other one writes in the note before it has heard of them', async () => {
    await phone.updateNote('n', { tags: ['Home', 'Health'], pinned: true, color: 'red', reminder_at: reminder });
    await phone.sync();
    await laptop.updateNote('n', { content: 'Call about Friday' });
    await laptop.sync();
    const all = { content: 'Call about Friday', tags: ['Home', 'Health'], pinned: true, color: 'red', reminder_at: reminder };
    expect(onServer()).toMatchObject(all);
    expect(laptop.row()).toMatchObject({ ...all, dirty: false });
    expect(laptop.row().base_settings).toBeUndefined();
  });

  it('get there while someone keeps typing in the note, also from a device whose clock is slow', async () => {
    await phone.updateNote('n', { pinned: true, deleted: true, deleted_at: at(1) });
    server.set('n', { ...onServer(), content: 'Call them', updated_at: new Date(Date.now() + 600e3).toISOString() });
    await phone.sync();
    expect(onServer()).toMatchObject({ pinned: true, deleted: true, content: 'Call them' });
  });

  it('go together: a label from each, one taken off, one written another way', async () => {
    server.set('n', { ...onServer(), tags: ['home', 'Bills', 'work'] });
    await phone.sync();
    await laptop.sync();
    await phone.updateNote('n', { tags: ['Home', 'Bills', 'work', 'Phone'] });
    await laptop.updateNote('n', { tags: ['home', 'work', 'Laptop'], archived: true });
    await phone.sync();
    await laptop.sync();
    await phone.sync();
    for (const n of [onServer(), phone.row(), laptop.row()]) expect(n).toMatchObject({ tags: ['Home', 'work', 'Phone', 'Laptop'], archived: true });
  });

  it('of one colour or reminder set on both, the later stays', async () => {
    await phone.updateNote('n', { color: 'red' });
    await later();
    await laptop.updateNote('n', { color: 'blue' });
    await laptop.sync();
    await phone.sync();
    expect(phone.row().color).toBe('blue');
  });
});

describe('a reminder that was moved on two devices', () => {
  const set = async (d, fields) => {
    await later();
    await d.updateNote('n', fields);
  };
  const other = '2027-01-03T08:00:00.000Z';

  it('is the later one, also when something else was changed after both', async () => {
    await set(laptop, { reminder_at: reminder });
    await laptop.sync();
    await set(phone, { reminder_at: other });
    await set(laptop, { pinned: true, tags: ['Home', 'Health'] });
    await laptop.sync();
    await phone.sync();
    expect(onServer()).toMatchObject({ reminder_at: other, pinned: true, tags: ['Home', 'Health'] });
  });

  it('and also when that was on the device with the earlier one', async () => {
    await set(phone, { reminder_at: other });
    await set(laptop, { reminder_at: reminder });
    await laptop.sync();
    await set(phone, { archived: true });
    await phone.sync();
    expect(onServer()).toMatchObject({ reminder_at: reminder, archived: true });
  });
});

describe('a reminder that repeats', () => {
  const daily = 'FREQ=DAILY;DTSTART=20270102T080000;TZID=UTC';
  const weekly = 'FREQ=WEEKLY;BYDAY=SA;DTSTART=20270102T080000;TZID=UTC';
  const next = '2027-01-03T08:00:00.000Z';
  const both = (n) => [n.reminder_at, n.reminder_repeat];
  // It rang: the server went on to the next time, which is nobody's change.
  const rang = () => server.set('n', { ...onServer(), reminder_at: next });
  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: Date.parse(reminder) - 3600e3 });
    await phone.updateNote('n', { reminder_at: reminder, reminder_repeat: daily });
    await phone.sync();
    await laptop.sync();
  });
  afterEach(() => vi.useRealTimers());

  it('goes up as one setting, and ends with its time', async () => {
    expect([both(onServer()), both(laptop.row())]).toEqual([[reminder, daily], [reminder, daily]]);
    await laptop.updateNote('n', { reminder_repeat: weekly });
    await laptop.sync();
    expect(requests.at(-1)).toMatchObject(['settings', [{ reminder_at: reminder, reminder_repeat: weekly, base_settings: { reminder_at: reminder, reminder_repeat: daily } }]]);
    const { undo } = await laptop.updateNotes(['n'], { reminder_at: null });
    expect(both(laptop.row())).toEqual([null, null]);
    await undo();
    expect(both(laptop.row())).toEqual([reminder, weekly]);
  });

  it('changed before it rang elsewhere still counts, and something else changed leaves the next time alone', async () => {
    await phone.updateNote('n', { pinned: true });
    await laptop.updateNote('n', { reminder_at: null });
    rang();
    vi.setSystemTime(Date.parse(reminder) + 60e3);
    await phone.sync();
    expect([onServer().pinned, ...both(phone.row())]).toEqual([true, next, daily]);
    await laptop.sync();
    expect([onServer().pinned, ...both(onServer())]).toEqual([true, null, null]);
  });

  it('goes on by itself on a device without a connection, which is no change to send', async () => {
    vi.setSystemTime(Date.parse(reminder) + 60e3);
    await phone.goesOn();
    expect(phone.row()).toMatchObject({ reminder_at: next, dirty: false });
    await phone.updateNote('n', { pinned: true });
    await phone.sync();
    expect(requests.at(-1)).toMatchObject(['settings', [{ id: 'n', pinned: true, base_settings: { pinned: false } }]]);
    expect(requests.at(-1)[1][0]).not.toHaveProperty('reminder_at');
    expect(both(onServer())).toEqual([reminder, daily]); // the server rings it for the others, when it gets to it
    rang();
    await phone.sync();
    expect([phone.row().pinned, ...both(phone.row())]).toEqual([true, next, daily]);
  });

  it('snoozed there rings then, and what goes up is what it is by now', async () => {
    const snoozed = new Date(Date.parse(reminder) + 3600e3).toISOString();
    vi.setSystemTime(Date.parse(reminder) + 60e3);
    await phone.goesOn();
    await phone.updateNote('n', { reminder_at: snoozed, reminder_sent: false });
    rang();
    vi.setSystemTime(Date.parse(snoozed) + 60e3);
    await phone.goesOn();
    expect(phone.row()).toMatchObject({ reminder_at: next, base_settings: { reminder_at: next } });
    await phone.sync();
    expect([both(onServer()), phone.row().dirty]).toEqual([[next, daily], false]);
  });

  it('snoozed on a device that rang it before the server did', async () => {
    const snoozed = new Date(Date.parse(reminder) + 3600e3).toISOString();
    vi.setSystemTime(Date.parse(reminder) + 5e3);
    await phone.goesOn();
    await phone.updateNote('n', { reminder_at: snoozed, reminder_sent: false });
    await phone.sync();
    expect(both(onServer())).toEqual([snoozed, daily]);
  });

  it('that rings while an edit of its note is on its way leaves nothing about it to send', async () => {
    vi.setSystemTime(Date.parse(reminder) + 5e3);
    await phone.updateNote('n', { content: 'Call them' });
    let typed;
    before = () => {
      before = null;
      typed = Promise.all([phone.updateNote('n', { content: 'Call them today' }), phone.goesOn()]);
    };
    await phone.sync();
    await typed;
    await phone.sync();
    expect(requests.at(-1)[1]).toMatchObject({ content: 'Call them today', reminder_at: reminder, base_settings: { reminder_at: reminder } });
    await phone.goesOn();
    expect(both(phone.row())).toEqual([next, daily]);
  });
});

describe('a new note', () => {
  it('whose first answer never came leaves what was set on another device since alone', async () => {
    const { id } = await phone.createNote({ title: 'Shopping', content: 'milk', tags: ['Home'] });
    before = () => {
      before = null;
      putNote(plain(requests.at(-1)[1])); // it did arrive
      failing(0);
    };
    await phone.sync();
    await laptop.sync();
    await laptop.updateNote(id, { pinned: true, tags: ['Lists'], reminder_at: reminder });
    await laptop.sync();
    await phone.updateNote(id, { content: 'milk\neggs', color: 'red' });
    await phone.sync();
    const all = { content: 'milk\neggs', pinned: true, tags: ['Lists'], reminder_at: reminder, color: 'red' };
    expect(server.get(id)).toMatchObject(all);
    expect(phone.rows.get(id)).toMatchObject({ ...all, dirty: false });
  });

  it('goes up as a note, with all it was given, also before anything is written in it', async () => {
    const { id } = await phone.createNote({ tags: ['Home'] });
    await phone.updateNote(id, { color: 'red' });
    await phone.sync();
    expect(requests.map(([name]) => name)).toEqual(['put']);
    expect(server.get(id)).toMatchObject({ tags: ['Home'], color: 'red', pinned: false });
  });
});

describe('settings changed while an answer is on its way', () => {
  it.each([
    ['of settings', { pinned: true }, 'settings'],
    ['of the text', { pinned: true, content: 'Call today' }, 'put'],
  ])('stay, on top of what the answer brings: %s', async (_, first, name) => {
    await laptop.updateNote('n', { tags: ['Home', 'Laptop'], color: 'red' });
    await laptop.sync();
    await phone.updateNote('n', first);
    let change;
    before = () => {
      before = null;
      change = phone.updateNote('n', { tags: ['Home', 'Phone'], pinned: false });
    };
    await phone.sync();
    await change;
    expect(requests.at(-1)[0]).toBe(name);
    expect(phone.row()).toMatchObject({ tags: ['Home', 'Laptop', 'Phone'], color: 'red', pinned: false, dirty: true });
    await phone.sync();
    expect(onServer()).toMatchObject({ tags: ['Home', 'Laptop', 'Phone'], color: 'red', pinned: false });
    expect(phone.row()).toMatchObject({ dirty: false });
  });

  it('a pin whose answer never came can be taken off again', async () => {
    await phone.updateNote('n', { pinned: true });
    putSettings(server, [{ id: 'n', pinned: true, base_settings: { pinned: false } }]); // it did arrive
    before = () => failing(0);
    await phone.sync();
    await phone.updateNote('n', { pinned: false });
    before = null;
    await phone.sync();
    expect(onServer().pinned).toBe(false);
  });

  it('a note deleted for good meanwhile stays deleted', async () => {
    await phone.updateNote('n', { deleted: true });
    let change;
    before = () => {
      before = null;
      change = phone.purgeNotes(['n']);
    };
    await phone.sync();
    await change;
    expect(phone.row()).toMatchObject({ purge: true, dirty: true });
    await phone.sync();
    expect(onServer().purged).toBe(true);
    expect(phone.rows.size).toBe(0);
  });
});

describe('many notes at once', () => {
  const ids = Array.from({ length: 300 }, (_, i) => `n${String(i).padStart(3, '0')}`);
  beforeEach(async () => {
    ids.forEach((id, i) => server.set(id, { ...onServer(), id, title: id, tags: ['Work', `n${i}`], updated_at: at(-i), edited_at: at(-i) }));
    await phone.sync();
    requests = [];
  });

  it('go up in two requests, with only what changed', async () => {
    const had = phone.writes();
    const { count } = await phone.updateNotes(ids, { color: 'red' });
    expect(phone.writes()).toBe(had + 1); // on the device in one go too
    await phone.sync();
    expect(count).toBe(300);
    expect(requests.map(([name, items]) => [name, items.length])).toEqual([['settings', 200], ['settings', 100]]);
    expect(requests[0][1][0]).toEqual({ id: 'n000', color: 'red', base_settings: { color: null }, settings_at: expect.any(String) });
    expect(ids.every((id) => server.get(id).color && phone.rows.get(id).color && !phone.rows.get(id).dirty)).toBe(true);
  });

  it('Undo puts back what they had, their order too, and nothing that was changed since', async () => {
    await phone.updateNotes(ids.slice(0, 2), { pinned: true });
    const was = await phone.order();
    const { undo } = await phone.updateNotes(ids, { archived: true, pinned: false });
    await phone.sync();
    await phone.updateNote('n005', { color: 'red' });
    await undo();
    await phone.sync();
    expect(await phone.order()).toEqual(was);
    expect(server.get('n000')).toMatchObject({ archived: false, pinned: true });
    expect(server.get('n005')).toMatchObject({ archived: false, pinned: false, color: 'red' });
  });

  it('those that are that way already are left alone, and Undo leaves them so', async () => {
    await phone.updateNote('n001', { pinned: true });
    await phone.sync();
    const { count, undo } = await phone.updateNotes(['n001', 'n002'], { pinned: true });
    expect(count).toBe(2);
    expect(phone.rows.get('n001').dirty).toBe(false);
    await undo();
    expect([phone.rows.get('n001').pinned, phone.rows.get('n002').pinned]).toEqual([true, false]);
  });

  it('one that may only be viewed sends no more than what changed, also on its own', async () => {
    const theirs = () => server.get('v');
    server.set('v', { ...onServer(), id: 'v', permission: 'view', reminder_at: '2027-01-02T08:00:00Z' });
    await phone.sync();
    await laptop.sync();
    await laptop.updateNote('v', { tags: ['Home', 'Holiday'], pinned: true });
    await laptop.sync();
    const set = { tags: ['Home', 'Holiday'], pinned: true, reminder_at: '2027-01-02T08:00:00Z' };
    await phone.updateNote('v', { reminder_at: reminder }); // the same time once more
    await phone.sync();
    expect(theirs()).toMatchObject(set);
    expect(phone.rows.get('v')).toMatchObject({ ...set, dirty: false });
    old = 500;
    await laptop.updateNote('v', { archived: true });
    await laptop.sync();
    await phone.updateNote('v', { color: 'red' });
    await phone.sync();
    expect(theirs()).toMatchObject({ ...set, archived: true, color: 'red' });
  });

  it('one the server says no to goes on its own, and holds up nobody', async () => {
    server.get('n001').no = 403;
    await phone.updateNotes(ids.slice(0, 3), { color: 'red' });
    await phone.sync();
    expect(requests.map(([name, x]) => [name, x.id || x.length])).toEqual([['settings', 3], ['put', 'n001']]);
    expect(server.get('n002').color).toBe('red');
  });

  it.each([404, 405])('a server that does not know the request (%s) gets them one by one', async (status) => {
    old = status;
    await phone.updateNotes(ids.slice(0, 3), { color: 'red' });
    await phone.sync();
    expect(requests.map(([name]) => name)).toEqual(['settings', 'put', 'put', 'put']);
    expect(server.get('n002').color).toBe('red');
    expect(phone.rows.get('n002').dirty).toBe(false);
  });

  it('one with new text as well, a new one, and one from before the app kept what it had, go on their own', async () => {
    await phone.updateNote('n001', { content: 'x', color: 'red' });
    await phone.createNote({ id: 'new', title: 'New', pinned: true });
    phone.rows.set('n002', { ...phone.rows.get('n002'), color: 'red', dirty: true, updated_at: new Date().toISOString() });
    await phone.sync();
    expect(requests.map(([name, p]) => [name, p.id, !!p.base_settings])).toEqual([['put', 'n001', true], ['put', 'n002', false], ['put', 'new', true]]);
    expect(['n001', 'n002'].map((id) => server.get(id).color)).toEqual(['red', 'red']);
  });

  it('are deleted for good in one go', async () => {
    await phone.updateNotes(ids, phone.toTrash);
    await phone.purgeNotes(ids);
    await phone.sync();
    expect(requests.map(([name, x]) => [name, x.length])).toEqual([['purges', 200], ['purges', 100]]);
    expect(phone.rows.size).toBe(1);
  });

  it('a label is renamed, merged or deleted in all of them, and put back as it was', async () => {
    server.set('v', { ...onServer(), id: 'v', permission: 'view', tags: ['work/Ideas'] });
    server.set('m', { ...onServer(), id: 'm', tags: ['Work', 'x', 'Job'] });
    phone.setLabelPrefs({ extra: ['Work/Empty'] });
    await phone.sync();
    const was = await phone.order();
    const tags = () => ['n000', 'v', 'm'].map((id) => phone.rows.get(id).tags);
    const at0 = tags();
    const renamed = await phone.renameLabel('Work', 'Job');
    expect(renamed.count).toBe(302);
    expect(tags()).toEqual([['Job', 'n0'], ['Job/Ideas'], ['Job', 'x']]);
    expect(phone.getLabelPrefs().extra).toEqual(['Job/Empty']);
    await phone.sync();
    expect(server.get('v').tags).toEqual(['Job/Ideas']);
    expect(await phone.order()).toEqual(was);
    await renamed.undo();
    expect(tags()).toEqual(at0);
    expect(phone.getLabelPrefs().extra).toEqual(['Work/Empty']);

    const deleted = await phone.deleteLabel('work');
    expect(tags()).toEqual([['n0'], ['work/Ideas'], ['x', 'Job']]);
    await deleted.undo();
    expect(tags().map((l) => l.toSorted())).toEqual(at0.map((l) => l.toSorted()));
  });

  it('a label is not renamed when that would make one too long to keep', async () => {
    await phone.updateNote('n', { tags: ['p', `p/${'x'.repeat(240)}1`] });
    expect(await phone.renameLabel('p', 'a much longer name')).toBe(false);
    expect(phone.row().tags[0]).toBe('p');
  });
});

describe('a note its owner put in Trash', () => {
  it('shows nowhere for the others, who can do nothing about it, until it is back', async () => {
    server.set('s', { ...onServer(), id: 's', permission: 'edit', deleted: true, deleted_at: at(1) });
    await phone.updateNote('n', phone.toTrash);
    await phone.sync();
    expect((await phone.listTrash()).map((n) => n.id)).toEqual(['n']);
    expect(await phone.order()).toEqual([]);
    server.set('s', { ...server.get('s'), deleted: false, deleted_at: null });
    await phone.sync();
    expect(await phone.order()).toEqual(['s']);
    expect((await phone.updateNotes(['s'], phone.toTrash)).count).toBe(0);
  });
});
