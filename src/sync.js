import { Api, getToken } from './api';
import * as db from './db';
import { liveCovers } from './live';
import { onSignOut, sessionEpoch, signingOut } from './session';
import { t } from './i18n';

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

const serverListeners = new Set();
/**
 * fn(changes) runs after a sync, with what changed on the server since the last one, this device's own edits
 * included: [{ id, type: 'created' | 'updated' | 'deleted', updated_at }]. By then the server has them all, so
 * reading them there gives the new version. Not called for the first download of an account's notes.
 */
export function onServerChanges(fn) {
  serverListeners.add(fn);
  return () => serverListeners.delete(fn);
}

const goneNote = (n) => !!(n.purged || n.deleted);
const mineOf = (n) => JSON.stringify([!!n.pinned, !!n.archived, n.color || null, n.tags || [], !!n.locked, !!n.is_template, n.reminder_at || null]);
/** What a note from the server means next to this device's copy of it from before (sent: how it was sent up in
 *  this sync, if it was): created, updated, deleted, or null when there is nothing new about it. */
export function changeType(before, now, sent) {
  if (sent) return sent;
  const had = before && !goneNote(before);
  if (goneNote(now)) return had ? 'deleted' : null;
  if (!had) return 'created';
  return before.updated_at !== now.updated_at || mineOf(before) !== mineOf(now) ? 'updated' : null;
}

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

// Settings that belong to the note's owner. Collaborators don't send them (the server ignores them).
// Pin, archive, colour, labels and reminder are each person's own (the server keeps a collaborator's apart).
const OWNER_ONLY = ['folder', 'is_template', 'locked', 'encrypted', 'deleted'];
const PERSONAL = ['pinned', 'archived', 'color', 'tags', 'reminder_at'];

async function pushNote(n, guard) {
  if (n.permission === 'view') {
    // View access: only this person's own settings can change.
    const payload = toPayload(n);
    const stored = await Api.patchMine(n.id, Object.fromEntries(PERSONAL.map((k) => [k, payload[k]])));
    guard();
    const local = await db.getNote(n.id);
    if (!local || local.updated_at === n.updated_at) await storeRemote(stored);
    return;
  }
  if (n.purge) {
    await Api.purgeNote(n.id).catch((e) => {
      if (e.status !== 404 && e.status !== 403) throw e;
    });
    guard();
    await db.deleteNoteLocal(n.id);
    return;
  }
  const payload = toPayload(n);
  if (n.permission && n.permission !== 'owner') OWNER_ONLY.forEach((k) => delete payload[k]);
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

// The server answered and said no to this note (as opposed to being unreachable, overloaded or the
// session having ended, which stop the whole sync and are retried later).
export const refusedNote = (e) => e?.status >= 400 && e.status < 500 && e.status !== 401 && e.status !== 408 && e.status !== 429;

// What happens to a note the server refused:
// - lost access to someone else's note (403, 404, 409): unsent text is kept as a new note of this
//   account's own, then the shared copy is removed from this device;
// - anything else (too large, invalid): the note stays unsent, marked with the reason, so the editor
//   can say so. It is tried again on the next sync, and the mark goes once it saves.
export async function keepRefused(n, e) {
  const lost = [403, 404, 409].includes(e.status) && n.permission && n.permission !== 'owner';
  if (!lost) {
    await db.putNote({ ...n, sync_error: e.message || t('Not saved ({status})', { status: e.status }) });
    return;
  }
  const changed = !n.encrypted && ((n.content || '') !== (n.base_content ?? '') || (n.title || '') !== (n.base_title ?? ''));
  if (changed) {
    const now = new Date().toISOString();
    await db.putNote({
      id: crypto.randomUUID(),
      title: t('{title} (unsaved copy)', { title: n.title || t('Untitled') }),
      content: n.content || '',
      pinned: false,
      deleted: false,
      tags: [],
      reminder_at: null,
      archived: false,
      color: null,
      is_template: false,
      locked: false,
      created_at: now,
      updated_at: now,
      dirty: true,
    });
    scheduleSync(500);
  }
  await db.deleteNoteLocal(n.id);
}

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
    const sent = new Map(); // note id -> what sending it up amounted to (see changeType)
    for (const n of dirty) {
      guard();
      // One note the server refuses must not hold back the others (or the download below).
      try {
        await pushNote(n, guard);
        // (base_title is kept from the first time a note is stored from the server.)
        sent.set(n.id, n.purge || n.deleted ? 'deleted' : n.permission || n.base_title !== undefined ? 'updated' : 'created');
      } catch (e) {
        if (e === SIGNED_OUT || !refusedNote(e)) throw e;
        guard();
        await keepRefused(n, e);
      }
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
    const changes = [];
    if (serverListeners.size && since) {
      for (const n of res?.notes || []) {
        const type = changeType(await db.getNote(n.id), n, sent.get(n.id));
        if (type) changes.push({ id: n.id, type, updated_at: n.updated_at });
      }
    }
    await db.storeRemoteNotes(res?.notes || [], (remote) => withBase({ ...remote, dirty: false }));
    guard();
    if (res?.server_time) await db.setMeta('since', res.server_time);
    if (!backfilled) await db.setMeta('trashBackfilled', true);
    set({ status: 'synced', lastSync: new Date().toISOString() });
    if (changes.length) serverListeners.forEach((fn) => fn(changes));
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
