// What becomes of the text on screen when the server ends a live session.
import { expect, it, vi } from 'vitest';

// The hook without a page: its effect runs once, as it does for one open note.
vi.mock('react', () => ({ useEffect: (fn) => void fn(), useMemo: (fn) => fn(), useState: (v) => [v, () => {}] }));
globalThis.document = { addEventListener() {} };
let stored;
vi.mock('../../db', () => ({ getNote: async () => stored }));
vi.mock('../../sync', () => ({ sync: vi.fn() }));
vi.mock('./useShowText', () => ({ plainCaret: () => null }));
let session;
vi.mock('../../live', () => ({
  LiveSession: class {
    constructor(_id, opts) {
      session = Object.assign(this, { opts, joined: true, peers: [], start() {} });
    }
  },
}));
const { sync } = await import('../../sync');
const { useLiveSession: run } = await import('./useLiveSession');

/** Ends the session; resolves to whether the text on screen went to be stored (which makes a copy where it can't be). */
async function ended({ saved, readOnly = false }) {
  const latest = { current: { title: 'Plan', content: 'ours', saved } };
  let stores;
  run({ id: 'a', enabled: true, doc: { latest, liveRef: { current: null }, flush: async () => void (stores = !latest.current.saved) }, fields: {} });
  session.readOnly = readOnly;
  sync.mockClear();
  session.opts.onEnd();
  await vi.waitFor(() => expect(sync).toHaveBeenCalledTimes(1));
  return stores;
}
const note = { id: 'a', title: 'Plan', content: 'ours', permission: 'edit' };
const lost = [undefined, { ...note, deleted: true }, { ...note, permission: 'view' }];

it('stores the text again when the session ends, as the note’s base has moved on', async () => {
  stored = note;
  expect(await ended({ saved: true })).toBe(true);
  expect(await ended({ saved: true, readOnly: true })).toBe(false);
});

it('leaves it when a sync has already found that the note is lost to this person, and all they wrote was stored', async () => {
  for (stored of lost) expect(await ended({ saved: true })).toBe(false);
});

it('still keeps words that weren’t stored yet then', async () => {
  for (stored of lost) expect(await ended({ saved: false })).toBe(true);
});
