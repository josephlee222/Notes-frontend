// Locked notes on two devices of one person, each with its own copy of the app's sync, lock and notes code, and a
// server that decides as Notes-backend app/locked.py does.
import { createHash } from 'node:crypto';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const hash = (s) => createHash('sha256').update(s || '').digest('hex');
const at = (s) => new Date(Date.parse('2026-12-20T00:00:00Z') + s * 1000).toISOString();

vi.stubGlobal('document', { addEventListener: () => {}, visibilityState: 'visible' });
vi.stubGlobal('window', { dispatchEvent: () => {}, addEventListener: () => {} });
vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {}, removeItem: () => {} });
Object.defineProperty(globalThis.navigator, 'onLine', { value: true, configurable: true });

const { mergeNote } = await import('./merge');
const { mergeSettings, putSettings, SETTINGS } = await import('./settings.fake');
const { ApiError } = await import('./api');
let server; // { notes, user }

const refuse = (code, data) => {
  throw new ApiError(code, 409, { code, ...data });
};
const TEXT = ['title', 'content', 'locked', 'encrypted'];
const BASE = ['base_title', 'base_content', 'base_encrypted', 'sent_hashes'];
const pick = (o, keys) => Object.fromEntries(keys.filter((k) => k in o).map((k) => [k, o[k]]));
const omit = (o, keys) => Object.fromEntries(Object.entries(o).filter(([k]) => !keys.includes(k)));
function putNote({ base_settings, settings_at, ...p }) {
  const s = server.notes.get(p.id);
  if (s && base_settings) {
    // Settings are worked in on their own, once the text is in.
    putNote(omit(p, SETTINGS));
    const now = server.notes.get(p.id);
    server.notes.set(p.id, { ...now, ...mergeSettings(now, { ...p, base_settings, settings_at }) });
    return { ...server.notes.get(p.id) };
  }
  const now = new Date().toISOString();
  const store = (fields) => {
    const n = omit({ ...s, updated_at: now, ...fields }, BASE);
    server.notes.set(p.id, n.encrypted ? { ...n, title: '', content: '', locked: true } : { ...n, encrypted: null, locked: false });
    return { ...server.notes.get(p.id) };
  };
  if (!s) return store(p);
  const was = { title: p.base_title, content: p.base_content };
  const same = (a, b) => a.title === b.title && a.content === b.content;
  const known = (text) => (p.sent_hashes || []).includes(hash(text));
  const older = p.updated_at < s.updated_at;
  if (s.encrypted || p.encrypted || p.base_encrypted) {
    // check_edit
    const fromThis = s.encrypted
      ? p.encrypted === s.encrypted || p.base_encrypted === hash(s.encrypted) || known(s.encrypted)
      : known(s.content) || same(s, p.base_encrypted && !p.encrypted ? p : was);
    if (fromThis) return store(older ? pick(p, TEXT) : p);
    if (s.encrypted && !p.encrypted && !p.base_encrypted && p.base_content !== undefined && same(p, was)) return older ? { ...s } : store(omit(p, TEXT));
    if (p.base_encrypted || p.base_content !== undefined) refuse('note_conflict', { note: { ...s } });
  }
  const text = p.base_content === undefined ? {} : mergeNote(was, s, p);
  if (older) return p.base_content === undefined || same(p, was) ? { ...s } : store(text);
  return store({ ...p, ...text });
}
const lockOf = (l) => JSON.stringify(l && omit(l, ['kid']));
function updateMe({ lock, replaces, same_key }) {
  const { user } = server;
  if (JSON.stringify(lock) === JSON.stringify(user.lock)) return { user };
  if (lockOf(replaces) !== lockOf(user.lock)) refuse('lock_changed', { lock: user.lock, old_locks: user.old_locks });
  if (!lock && [...server.notes.values()].some((n) => n.encrypted)) refuse('locked_notes', {});
  server.user = { ...user, lock, old_locks: user.lock && !(lock && same_key) ? [user.lock, ...user.old_locks] : user.old_locks };
  return { user: server.user };
}

async function device() {
  vi.resetModules();
  const rows = new Map();
  const meta = new Map();
  const changeNotes = (ids, fn) =>
    ids.map((id) => {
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
    storeRemoteNotes: async (notes, prep) => notes.forEach((n) => !rows.get(n.id)?.dirty && rows.set(n.id, prep(n))),
    getMeta: async (k) => meta.get(k),
    setMeta: async (k, v) => meta.set(k, v),
  }));
  vi.doMock('./liveSessions', () => ({ liveCovers: () => false }));
  vi.doMock('./session', () => ({ accountChanged: () => false, onSignOut: () => {}, sessionEpoch: () => 0, signingOut: () => false }));
  vi.doMock('./api', () => ({
    ApiError,
    MODULES_STALE: 'stale',
    getToken: () => 't',
    Api: {
      putNote: async (p) => putNote(JSON.parse(JSON.stringify(p))),
      putSettings: async (items) => putSettings(server.notes, JSON.parse(JSON.stringify(items))),
      listNotes: async () => ({ notes: [...server.notes.values()].map((n) => ({ ...n })), server_time: at(0) }),
      getNote: async (id) => ({ ...server.notes.get(id) }),
      purgeNote: async (id) => server.notes.delete(id),
      updateMe: async (d) => updateMe(d),
    },
  }));
  const [{ sync }, lock, notes, locked, { readText, isLocked }] = await Promise.all([
    import('./sync'),
    import('./lock'),
    import('./notes'),
    import('./lockedNotes'),
    import('./lockedText'),
  ]);
  const self = {
    rows,
    sync,
    lock,
    ...locked,
    purgeNotes: notes.purgeNotes,
    row: () => rows.get('n'),
    read: async () => (await readText(self.row()))?.content,
    // What the open editor does with a typed text (useNoteDoc's storeText).
    edit: async (fn) => {
      const n = self.row();
      const text = await readText(n);
      const next = { ...text, content: fn(text.content) };
      delete next.old;
      return notes.updateNote('n', isLocked(n) ? { encrypted: await lock.encryptNote(next) } : next);
    },
    change: (fields) => notes.updateNote('n', fields),
    unlock: async (pin = '1111') => {
      const user = await lock.unlockWithPin(server.user, pin);
      await locked.openWaiting();
      await sync();
      return user;
    },
  };
  return self;
}

let a;
let b;
const both = 'top A\n\nmiddle\n\nbottom B';
const START = 'top\n\nmiddle\n\nbottom';
const editA = (s) => s.replace('top', 'top A');
const editB = (s) => s.replace('bottom', 'bottom B');
const later = () => new Promise((r) => setTimeout(r, 5));
const onServer = () => server.notes.get('n');
const sealed = () => {
  expect(onServer()).toMatchObject({ locked: true, title: '', content: '' });
  expect(onServer().encrypted).toBeTruthy();
};

beforeAll(async () => {
  a = await device();
  b = await device();
}, 20_000);
beforeEach(async () => {
  for (const d of [a, b]) {
    d.rows.clear();
    await d.lock.relock();
  }
  server = { notes: new Map([['n', { id: 'n', title: 'T', content: START, encrypted: null, locked: false, permission: 'owner', tags: [], updated_at: at(1) }]]), user: { id: 1, lock: null, old_locks: [] } };
  await a.lock.setPin(server.user, '1111');
  await a.sync();
  await b.sync();
});

describe('a note locked on one device', () => {
  it('keeps what was typed on another that had not heard of it, until it is unlocked there', async () => {
    await b.edit(editB);
    await a.lockNote('n');
    await a.sync();
    sealed();
    const before = onServer().encrypted;
    await b.sync();
    expect(onServer().encrypted).toBe(before);
    expect(b.row()).toMatchObject({ locked: true, title: '', content: '', dirty: true, unsent: { base: { content: START } } });
    expect(b.row().sync_error).toMatch(/unlocked here/);
    await b.sync(); // and it waits, however often this runs
    expect(b.row().unsent).toBeTruthy();
    await b.unlock();
    sealed();
    expect([b.row().dirty, b.row().unsent, b.row().sync_error]).toEqual([false, undefined, undefined]);
    await a.edit(editA);
    await a.sync();
    expect(await a.read()).toBe(both);
  });

  it('gets those words without the PIN when it was unlocked again', async () => {
    await b.edit(editB);
    await a.lockNote('n');
    await a.sync();
    await b.sync();
    expect(b.row().unsent).toBeTruthy();
    await a.unlockNote('n');
    await a.edit(editA);
    await a.sync();
    await b.sync();
    expect(onServer()).toMatchObject({ locked: false, content: both });
    expect(b.row()).toMatchObject({ locked: false, content: both, dirty: false });
  });

  it('takes a changed colour from a device that had not heard of it, and stays locked', async () => {
    await a.lockNote('n');
    await a.sync();
    await later();
    await b.change({ color: 'red' });
    await b.sync();
    sealed();
    expect(onServer().color).toBe('red');
    expect(b.row()).toMatchObject({ locked: true, dirty: false });
    expect(b.row().unsent).toBeUndefined();
  });

  it('is locked with what another device wrote in it just before', async () => {
    await a.lockNote('n');
    await b.edit(editB);
    await b.sync();
    await a.edit(editA);
    await a.sync();
    sealed();
    expect(await a.read()).toBe(both);
  });

  it('is locked with what others typed in it while it was being encrypted', async () => {
    const { subtle } = crypto;
    const encrypt = subtle.encrypt.bind(subtle);
    vi.spyOn(subtle, 'encrypt').mockImplementationOnce((...args) => {
      a.rows.set('n', { ...a.row(), content: both, base_content: both }); // as a live session stores it
      return encrypt(...args);
    });
    await a.lockNote('n');
    expect(await a.read()).toBe(both);
  });

  it('leaves no readable text on the device once it is sent', async () => {
    await a.lockNote('n');
    await a.sync();
    expect(JSON.stringify([...a.rows.values()])).not.toContain('middle');
    await b.sync();
    expect(JSON.stringify([...b.rows.values()])).not.toContain('middle');
  });
});

describe('a note locked on both devices', () => {
  it('has what each of them wrote in it', async () => {
    await b.unlock();
    await a.edit(editA);
    await a.lockNote('n');
    await b.edit(editB);
    await b.lockNote('n');
    await a.sync();
    await b.sync();
    await a.sync();
    sealed();
    expect([await a.read(), await b.read()]).toEqual([both, both]);
  });
});

describe('a note locked under a key this device has not heard of', () => {
  // b still has the first PIN's key; the PIN was removed and set anew elsewhere.
  beforeEach(async () => {
    await b.unlock();
    await a.lock.setPin(await a.lock.clearPin(server.user), '2222');
  });

  it('keeps the words typed on this one, until it is unlocked with the new PIN', async () => {
    await b.edit(editB);
    await a.lockNote('n');
    await a.sync();
    await b.sync();
    sealed();
    expect(b.row()).toMatchObject({ locked: true, content: '', unsent: { base: { content: START } } });
    b.lock.lockChanged(server.user);
    await b.lock.relock();
    await b.unlock('2222');
    expect(await b.read()).toBe(START.replace('bottom', 'bottom B'));
    expect([b.row().dirty, b.row().unsent]).toEqual([false, undefined]);
  });
});

describe('a locked note edited on two devices', () => {
  beforeEach(async () => {
    await a.lockNote('n');
    await a.sync();
    await b.sync();
    await b.unlock();
  });

  it('keeps both edits', async () => {
    await a.edit(editA);
    await b.edit(editB);
    await a.sync();
    await b.sync();
    await a.sync();
    sealed();
    expect(await a.read()).toBe(both);
    expect(await b.read()).toBe(both);
    expect([a.row().dirty, b.row().dirty]).toEqual([false, false]);
  });

  it('keeps them too when one was locked again before it synced', async () => {
    await a.edit(editA);
    await b.edit(editB);
    await a.sync();
    await b.lock.relock();
    await b.sync();
    expect(b.row()).toMatchObject({ dirty: true, sync_error: expect.stringMatching(/unlocked here/) });
    await b.unlock();
    expect(await b.read()).toBe(both);
    await a.sync();
    expect(await a.read()).toBe(both);
  });

  it('stays unlocked when one of them removed the lock, with the other edit in it', async () => {
    await b.edit(editB);
    await a.edit(editA);
    await a.unlockNote('n');
    await a.sync();
    expect(onServer()).toMatchObject({ locked: false, encrypted: null });
    await b.sync();
    expect(onServer()).toMatchObject({ locked: false, content: both });
    expect(b.row()).toMatchObject({ locked: false, content: both, dirty: false });
  });

  it('is unlocked also when the other device sent its edit first', async () => {
    await a.unlockNote('n');
    await b.edit(editB);
    await b.sync();
    await a.sync();
    expect(onServer()).toMatchObject({ locked: false, content: START.replace('bottom', 'bottom B') });
  });

  it('counts as written in now when the words go in while it is in Trash, also if they are older than its last edit', async () => {
    await b.edit(editB);
    await later();
    await a.edit(editA);
    await a.change({ deleted: true });
    await a.sync();
    const { edited_at } = onServer();
    await later(); // both could fall in one millisecond
    await b.sync();
    expect(await b.read()).toBe(both);
    expect(onServer().deleted).toBe(true);
    expect(onServer().edited_at > edited_at).toBe(true);
  });

  it('settings changed on one and text on the other both stay', async () => {
    await b.edit(editB);
    await a.change({ color: 'red' });
    await b.sync();
    await a.sync();
    expect(onServer().color).toBe('red');
    expect(await a.read()).toBe(START.replace('bottom', 'bottom B'));
  });

  it('settings changed on both stay with both texts', async () => {
    await b.edit(editB);
    await b.change({ pinned: true, tags: ['B'] });
    await later();
    await a.change({ color: 'red', tags: ['A'] });
    await a.edit(editA);
    await a.sync();
    const { edited_at } = a.row();
    await b.sync();
    expect(onServer()).toMatchObject({ color: 'red', pinned: true, tags: ['A', 'B'], edited_at });
    expect(await b.read()).toBe(both);
  });

  it('an older edit of its text leaves a newer colour alone', async () => {
    await b.edit(editB);
    await later();
    await a.change({ color: 'red' });
    await a.sync();
    await b.sync();
    expect(onServer().color).toBe('red');
    expect(b.row()).toMatchObject({ color: 'red', dirty: false });
    await a.sync();
    expect(await a.read()).toBe(START.replace('bottom', 'bottom B'));
  });
});

it('a note with words that wait for the key can be deleted forever', async () => {
  await b.edit(editB);
  await a.lockNote('n');
  await a.sync();
  await b.sync();
  expect(b.row().unsent).toBeTruthy();
  await b.purgeNotes(['n']);
  await b.sync();
  expect(onServer()).toBeUndefined();
  expect(b.row()).toBeUndefined();
});

describe('removing the PIN', () => {
  it('is refused while the server has locked notes', async () => {
    await a.lockNote('n');
    await a.sync();
    await expect(a.lock.clearPin(server.user)).rejects.toMatchObject({ code: 'locked_notes' });
  });

  it('leaves a note locked elsewhere meanwhile within reach', async () => {
    await b.unlock();
    await b.lockNote('n'); // not synced yet
    const user = await a.lock.clearPin(server.user);
    expect(user.lock).toBeNull();
    await b.sync();
    b.lock.lockChanged(server.user);
    a.lock.lockChanged(server.user);
    await a.sync();
    sealed();
    // b still has the key, and with no PIN on the account there is nothing to lock it with.
    await b.openNote('n');
    await b.sync();
    expect(onServer()).toMatchObject({ locked: false, content: START });
  });

  it('a note under the earlier PIN is locked with the new one', async () => {
    await b.unlock();
    await b.lockNote('n');
    const none = await a.lock.clearPin(server.user);
    await a.lock.setPin(none, '2222');
    await b.sync();
    await a.sync();
    const c = await device();
    c.lock.lockChanged(server.user);
    await c.sync();
    await c.unlock('2222');
    await expect(c.openNote('n')).rejects.toThrow('Locked');
    // Entering it once is enough for all its notes.
    expect(await c.lock.unlockOld(server.user, '1111')).toBe(true);
    const { edited_at } = c.row();
    await c.openWaiting();
    await c.sync();
    expect(c.row()).toMatchObject({ dirty: false, edited_at }); // nobody wrote in it
    const d = await device();
    await d.sync();
    await d.unlock('2222');
    expect(await d.read()).toBe(START);
  });
});

it('does not open a note under an earlier PIN without the current one', async () => {
  await a.lockNote('n');
  a.lock.lockChanged({ lock: { ...server.user.lock, kid: 'another' } });
  await a.openNote('n'); // the key goes while this opens it
  expect(a.row().encrypted).toBeTruthy();
  await a.lock.relock();
  await expect(a.openNote('n')).rejects.toThrow('Locked');
  expect(a.row().encrypted).toBeTruthy();
});
