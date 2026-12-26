import { beforeEach, expect, it, vi } from 'vitest';

// What outlasts a page: the stored files, the notes, and who holds which lock.
const kept = { files: new Map(), notes: new Map(), locks: new Map() };
let session = new AbortController();
let account = 1;
let answers; // what the server says to each upload, in turn: a function, or 'never'
const upload = vi.fn();
const res = (n, kind = 'image') => ({ kind, url: `https://api.test/uploads/${n}.png`, size: 9, original_name: `${n}.pdf` });
const fails = (status, message = 'no') => () => Promise.reject(Object.assign(new Error(message), { status }));

vi.stubGlobal('window', { addEventListener: (type, fn) => (on[type] = fn) });
vi.stubGlobal('document', { addEventListener: (type, fn) => (on[type] = fn), visibilityState: 'visible' });
let on = {};
vi.stubGlobal('navigator', {
  onLine: true,
  locks: {
    // One at a time for each name; the next has it when the promise of the one before is through.
    request: (name, { signal }, fn) => {
      const turn = (kept.locks.get(name) || Promise.resolve()).then(() => (signal.aborted ? undefined : fn()));
      kept.locks.set(name, turn);
      return turn;
    },
  },
});
vi.mock('../api', () => ({ Api: { upload: (...x) => upload(...x) }, getToken: () => 'token' }));
let working;
vi.mock('../appUpdate', () => ({ holdUpdate: (f) => (working = f) }));
vi.mock('../db', () => ({ getNote: async (id) => kept.notes.get(id) }));
vi.mock('../lockedText', () => ({ isLocked: (n) => !!n.encrypted }));
vi.mock('../notes', () => ({
  owns: (n) => !n.shared,
  updateNote: async (id, change) => {
    const patch = change(kept.notes.get(id));
    if (!patch) return null;
    kept.notes.set(id, { ...kept.notes.get(id), ...patch });
    return kept.notes.get(id);
  },
}));
vi.mock('../session', () => ({ accountChanged: () => false, currentAccount: () => account, sessionSignal: () => session.signal, signingOut: () => false }));
let notesChanged;
vi.mock('../sync', () => ({ onNotesChanged: (f) => (notesChanged = f) }));
vi.mock('./shrink', () => ({ shrinkPhoto: async (f) => f }));
vi.mock('./store', () => {
  const list = [];
  const changed = () => list.forEach((f) => f());
  return {
    onFiles: (f) => list.push(f),
    showFiles: () => {},
    allFiles: async () => [...kept.files.values()].map((f) => f.info),
    getFile: async (id) => kept.files.get(id)?.info,
    bytesOf: async (id) => kept.files.get(id)?.bytes,
    putFile: async (info, bytes) => (kept.files.set(info.id, { info, bytes }), changed()),
    dropFile: async (id) => (kept.files.delete(id), changed()),
    changeFile: async (id, fn) => {
      const f = kept.files.get(id);
      const next = f && fn(f.info);
      if (next) f.info = next;
      return f && (next || f.info);
    },
  };
});

/** A window of the app: the manager with nothing in it yet. */
const openWindow = async () => {
  vi.resetModules();
  on = {};
  return import('./queue');
};
const file = (name, type = 'image/png') => new File(['123456789'], name, { type });
const settle = async (ms = 0) => {
  for (let i = 0; i < 12; i++) await vi.advanceTimersByTimeAsync(ms ? ms / 12 : 0);
};
const text = (id = 'a') => kept.notes.get(id).content;

beforeEach(async () => {
  vi.useFakeTimers();
  session.abort();
  await settle();
  session = new AbortController();
  account = 1;
  navigator.onLine = true;
  Object.values(kept).forEach((m) => m.clear());
  kept.notes.set('a', { id: 'a', title: 'A', content: 'Hello' });
  answers = [];
  upload.mockReset().mockImplementation((f, kind, progress, signal) => {
    const answer = answers.shift() || (() => Promise.resolve(res(f.name.split('.')[0], kind)));
    return Promise.race([answer === 'never' ? new Promise(() => {}) : answer(f), new Promise((_, no) => signal.addEventListener('abort', () => no(new Error('stopped'))))]);
  });
});

it('nothing that waits its turn goes out after signing out', async () => {
  answers = ['never', 'never', 'never'];
  const q = await openWindow();
  q.addUploads('a', [1, 2, 3, 4, 5].map((n) => file(`${n}.png`)));
  await settle();
  expect(upload).toHaveBeenCalledTimes(2);
  expect([q.uploadsInto('a'), q.uploadsInto('b'), working()]).toEqual([true, false, true]);
  session.abort();
  session = new AbortController();
  await settle();
  expect(upload).toHaveBeenCalledTimes(2);
  expect([q.uploadsInto('a'), working()]).toEqual([false, false]);
  kept.files.clear(); // (session.js does this)
  account = 2;
  kept.notes.set('b', { id: 'b', content: '' });
  q.addUploads('b', [file('next.png')]); // the next account's
  await settle();
  expect(upload).toHaveBeenCalledTimes(3);
});

it('files picked together go in in that order, whichever is there first', async () => {
  let first;
  answers = [() => new Promise((ok) => (first = () => ok(res(1))))];
  const q = await openWindow();
  q.addUploads('a', [file('1.png'), file('2.png')]);
  await settle();
  expect(text()).toBe('Hello');
  first();
  await settle();
  expect(text()).toBe('Hello\n\n![1](https://api.test/uploads/1.png)\n\n![2](https://api.test/uploads/2.png)\n');
  expect(kept.files.size).toBe(0);
});

it('a file added offline is kept, and goes out when the connection is back', async () => {
  navigator.onLine = false;
  const notify = vi.fn();
  const q = await openWindow();
  q.addUploads('a', [file('1.png')], { notify });
  await settle(60_000);
  expect([upload.mock.calls.length, kept.files.size, text()]).toEqual([0, 1, 'Hello']);
  expect(notify.mock.calls[0][0]).toMatch(/offline/);
  navigator.onLine = true;
  on.online();
  await settle();
  expect([kept.files.size, text()]).toEqual([0, 'Hello\n\n![1](https://api.test/uploads/1.png)\n']);
});

it('is tried again by itself with growing pauses while the server is in trouble', async () => {
  answers = [fails(0), fails(502), fails(503)];
  const notify = vi.fn();
  const q = await openWindow();
  q.addUploads('a', [file('1.png')], { notify });
  await settle();
  expect(upload).toHaveBeenCalledTimes(1);
  await settle(7_000);
  expect(upload).toHaveBeenCalledTimes(2);
  await settle(7_000); // longer than the first pause, shorter than the second
  expect(upload).toHaveBeenCalledTimes(2);
  await settle(15_000);
  expect(upload).toHaveBeenCalledTimes(3);
  expect(notify).toHaveBeenCalledTimes(1); // said once, not each time
  await settle(60_000);
  expect(text()).toContain('![1](');
});

it('what the server refuses says why and waits for the person', async () => {
  answers = [fails(413, 'Your storage is full')];
  const notify = vi.fn();
  const q = await openWindow();
  q.addUploads('a', [file('1.png'), file('2.png')], { notify });
  await settle(3_600_000);
  on.online();
  await settle();
  expect(upload).toHaveBeenCalledTimes(2);
  expect(notify.mock.calls[0][0]).toContain('Your storage is full');
  expect(text()).toContain('![2]('); // it doesn't hold up the others
  const [id] = kept.files.keys();
  expect(kept.files.get(id).info.refused).toBe('Your storage is full');
  q.retryUpload(id);
  await settle();
  expect([text().includes('![1]('), kept.files.size]).toEqual([true, 0]);
});

it('goes on after the app was closed, for a note that is not open, once', async () => {
  answers = ['never'];
  const before = await openWindow();
  before.addUploads('a', [file('1.png')]);
  await settle();
  expect(kept.files.size).toBe(1);
  kept.locks.clear(); // that window is gone
  const q = await openWindow();
  await Promise.all([q.resumeUploads(vi.fn()), q.resumeUploads(vi.fn())]);
  await settle();
  expect(upload).toHaveBeenCalledTimes(2);
  expect([kept.files.size, text()]).toEqual([0, 'Hello\n\n![1](https://api.test/uploads/1.png)\n']);
});

it('a file that was sent just before the app was closed is not sent again, and is in the note once', async () => {
  const info = { id: 'x', user: 1, noteId: 'a', batch: 'b', at: 1, name: '1.png', type: 'image/png', size: 9, res: res(1), sentAt: Date.now() };
  kept.files.set('x', { info, bytes: new ArrayBuffer(9) });
  kept.notes.get('a').content = 'Hello\n\n![1](https://api.test/uploads/1.png)\n\nmore';
  const q = await openWindow();
  await q.resumeUploads(vi.fn());
  await settle();
  expect([upload.mock.calls.length, kept.files.size, text()]).toEqual([0, 0, 'Hello\n\n![1](https://api.test/uploads/1.png)\n\nmore']);
});

it('two windows: one sends it, the other when that one is closed', async () => {
  answers = ['never'];
  const one = await openWindow();
  one.addUploads('a', [file('1.png')]);
  await settle();
  const two = await openWindow();
  await two.resumeUploads(vi.fn());
  await settle(3_600_000);
  expect(upload).toHaveBeenCalledTimes(1);
  one.removeUpload([...kept.files.keys()][0]);
  await settle();
  expect([upload.mock.calls.length, kept.files.size, text()]).toEqual([1, 0, 'Hello']); // taken off there: nothing for this one
});

it('another account neither sends nor keeps what someone else left', async () => {
  kept.files.set('x', { info: { id: 'x', user: 2, noteId: 'a', at: 1, name: '1.png', type: 'image/png', size: 9 }, bytes: new ArrayBuffer(9) });
  const q = await openWindow();
  await q.resumeUploads(vi.fn());
  await settle();
  expect([upload.mock.calls.length, kept.files.size, q.uploadsInto('a')]).toEqual([0, 0, false]);
});

it.each([
  ['in Trash', { deleted: true }, /Trash/],
  ['locked', { encrypted: 'x' }, /locked/],
  ['view only', { permission: 'view' }, /can't edit/],
  ['no longer shared', { deleted: true, shared: true }, /isn't shared/],
])('a note that is %s: the file stays, and goes in when the note takes it again', async (_, state, words) => {
  const note = kept.notes.get('a');
  kept.notes.set('a', { ...note, ...state });
  const notify = vi.fn();
  const q = await openWindow();
  q.addUploads('a', [file('1.png')], { notify });
  await settle();
  expect([upload.mock.calls.length, kept.files.size, kept.notes.get('a').content]).toEqual([0, 1, 'Hello']);
  expect(notify.mock.calls[0][0]).toMatch(words);
  kept.notes.set('a', note);
  notesChanged();
  await settle();
  expect([kept.files.size, text().includes('![1](')]).toEqual([0, true]);
});

it('goes in at the caret of an open note, and only once it is stored there is it forgotten', async () => {
  const q = await openWindow();
  const insert = vi.fn().mockResolvedValueOnce(null).mockResolvedValue(true); // first a word is being typed
  q.registerInserter('a', insert);
  q.addUploads('a', [file('1.png')]);
  await settle();
  expect([insert.mock.calls.length, kept.files.size]).toEqual([1, 1]);
  await settle(1_500);
  expect(insert).toHaveBeenLastCalledWith('![1](https://api.test/uploads/1.png)', 'https://api.test/uploads/1.png', false);
  expect([kept.files.size, text()]).toEqual([0, 'Hello']); // (the editor put it in)
});

it('removing a file can be undone', async () => {
  navigator.onLine = false;
  const q = await openWindow();
  q.addUploads('a', [file('1.png')]);
  await settle();
  const undo = q.removeUpload([...kept.files.keys()][0]);
  await settle();
  expect([kept.files.size, q.uploadsInto('a')]).toEqual([0, false]);
  await undo();
  await settle();
  expect(kept.files.size).toBe(1);
  navigator.onLine = true;
  on.online();
  await settle();
  expect(text()).toContain('![1](');
});
