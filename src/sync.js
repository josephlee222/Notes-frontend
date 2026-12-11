import { Api, getToken } from './api';
import * as db from './db';
import { liveCovers } from './live';
import { onSignOut, sessionEpoch, signingOut } from './session';

const listeners = new Set();
let state = { status: 'idle', lastSync: null, error: null };
let running = null;
let again = false;

function set(patch) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l(state));
}

export function subscribeSync(fn) {
  listeners.add(fn);
  fn(state);
  return () => listeners.delete(fn);
}

const changeListeners = new Set();
export function onNotesChanged(fn) {
  changeListeners.add(fn);
  return () => changeListeners.delete(fn);
}
export function emitNotesChanged() {
  changeListeners.forEach((l) => l());
}
// Notes changed by another tab of the app on this device.
db.onExternalChange(emitNotesChanged);

function toPayload(n) {
  return {
    id: n.id,
    title: n.title,
    content: n.content,
    pinned: !!n.pinned,
    deleted: !!n.deleted,
    tags: n.tags || [],
    folder: null,
    reminder_at: n.reminder_at || null,
    archived: !!n.archived,
    color: n.color || null,
    is_template: !!n.is_template,
    locked: !!n.locked,
    encrypted: n.encrypted || null,
    created_at: n.created_at,
    updated_at: n.updated_at,
  };
}

// Remember the server's text as the base for the next edit (see base_content above).
export const withBase = (n) => (n.encrypted ? n : { ...n, base_title: n.title || '', base_content: n.content || '' });

async function storeRemote(remote) {
  if (remote.purged) await db.deleteNoteLocal(remote.id);
  else await db.putNote(withBase({ ...remote, dirty: false }));
}

// Thrown when the account signed out while this sync was waiting on the server: its answers belong to
// the old account and must not be written to the device.
const SIGNED_OUT = new Error('Signed out');

async function runSync() {
  if (!getToken() || signingOut()) return;
  const epoch = sessionEpoch();
  const guard = () => {
    if (epoch !== sessionEpoch()) throw SIGNED_OUT;
  };
  if (!navigator.onLine) {
    set({ status: 'offline' });
    return;
  }
  set({ status: 'syncing', error: null });
  try {
    const dirty = await db.getDirtyNotes();
    for (const n of dirty) {
      guard();
      if (n.permission === 'view') {
        await db.putNote({ ...n, dirty: false });
        continue;
      }
      if (n.purge) {
        await Api.purgeNote(n.id).catch((e) => {
          if (e.status !== 404) throw e;
        });
        guard();
        await db.deleteNoteLocal(n.id);
        continue;
      }
      const payload = toPayload(n);
      // A note open in live editing gets its text saved by the live session; sending it here too
      // could overwrite someone else's newer typing.
      if (liveCovers(n.id)) {
        delete payload.title;
        delete payload.content;
      } else if (typeof n.base_content === 'string' && !n.encrypted) {
        // The text this edit started from, so the server can merge instead of overwriting newer edits.
        payload.base_content = n.base_content;
        payload.base_title = n.base_title ?? '';
      }
      const stored = await Api.putNote(payload);
      guard();
      const local = await db.getNote(n.id);
      // Only overwrite if the note wasn't edited again while the request was in flight.
      if (!local || local.updated_at === n.updated_at) await storeRemote(stored || n);
    }
    // Devices that did their first full sync before trashed notes were included run one more
    // full listing, so notes trashed elsewhere appear in Trash.
    const backfilled = await db.getMeta('trashBackfilled');
    const since = backfilled ? await db.getMeta('since') : null;
    const res = await Api.listNotes(since);
    guard();
    // All changes from the server in one transaction (a first sync of a few hundred notes used to
    // take two per note). Notes with unsent edits here are skipped: they're sent next time and merged.
    guard();
    await db.storeRemoteNotes(res?.notes || [], (remote) => withBase({ ...remote, dirty: false }));
    guard();
    if (res?.server_time) await db.setMeta('since', res.server_time);
    if (!backfilled) await db.setMeta('trashBackfilled', true);
    set({ status: 'synced', lastSync: new Date().toISOString() });
  } catch (e) {
    if (e === SIGNED_OUT || epoch !== sessionEpoch()) return;
    // No answer at all: offline if the device says so, otherwise the server can't be reached.
    set({ status: e.status === 0 ? (navigator.onLine ? 'unreachable' : 'offline') : 'error', error: e.message });
  } finally {
    if (epoch === sessionEpoch()) emitNotesChanged();
  }
}

export function sync() {
  if (running) {
    again = true;
    return running;
  }
  running = runSync().finally(async () => {
    running = null;
    if (again) {
      again = false;
      await sync();
    }
  });
  return running;
}

let timer = null;
export function scheduleSync(delay = 1500) {
  clearTimeout(timer);
  timer = setTimeout(sync, delay);
}

// Sign-out: no more syncs for this account. A sync already running stops at its next step (its requests
// were cancelled), and is awaited so nothing it does lands after the wipe.
onSignOut('sync', async () => {
  clearTimeout(timer);
  again = false;
  await running?.catch(() => {});
  set({ status: 'idle', lastSync: null, error: null });
});
