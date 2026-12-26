import { Api, getToken } from './api';
import * as db from './db';
import { liveCovers } from './live';
import { accountChanged, onSignOut, sessionEpoch, signingOut } from './session';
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

// Every note on this device carries the text its own text was made from and that the server has too (base_title,
// base_content). It goes up with an edit, so the server can tell what was changed here from what others changed.
// It only ever moves together with the text: when the server's text is stored here (withBase), and when the
// server has answered an edit (storeAnswer).
export const withBase = (n) => (n.encrypted ? n : { ...n, base_title: n.title || '', base_content: n.content || '' });

// Stores the server's answer to a note that was sent (n, as it was then; withText: its text went along). If it was
// edited again meanwhile, those edits stay to be sent next, now made from the text that was sent. Not from the answer:
// that may hold someone else's words too, and without them the next edit would look like it deletes them.
function storeAnswer(n, stored, withText) {
  return db.changeNote(n.id, (now) => {
    if (!now) return undefined;
    if (now.updated_at === n.updated_at && !now.purge) return stored.purged ? null : withBase({ ...stored, dirty: false });
    // Another tab went on while this one waited: the note has newer answers by now, and a base to go with them.
    if (!now.dirty || now.base_content !== n.base_content || now.base_title !== n.base_title) return undefined;
    const rest = { ...now, sent_hashes: undefined, sync_error: undefined };
    return withText && !now.encrypted ? { ...rest, base_title: n.title || '', base_content: n.content || '' } : rest;
  });
}

// A text's name in sent_hashes: what was sent up without the answer coming back (the connection dropped). If the
// server did get it, it knows from this that the text it holds is this device's own and not someone else's edit.
async function textHash(text) {
  if (!crypto.subtle) return null; // a server without HTTPS on a home network: browsers leave it out there
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');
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
    await storeAnswer(n, stored, false);
    return;
  }
  if (n.purge) {
    await Api.purgeNote(n.id, !!n.deleted).catch((e) => {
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
    if (n.sent_hashes) payload.sent_hashes = n.sent_hashes;
    const hash = await textHash(n.content || '');
    if (hash) await db.changeNote(n.id, (now) => now && { ...now, sent_hashes: [...(now.sent_hashes || []).filter((h) => h !== hash).slice(-4), hash] });
    guard();
  }
  const stored = await Api.putNote(payload);
  guard();
  // Deleted forever on another device while it was edited here: what was written since is kept.
  if (stored?.purged && textEdited(n) && (n.title || n.content)) await keepNewCopy(n);
  await storeAnswer(n, stored || n, 'content' in payload && !n.encrypted);
}

// The server answered and said no to this note, or stumbled over it (500), as opposed to being unreachable, overloaded
// or the session having ended, which stop the whole sync and are retried later.
export const refusedNote = (e) => e?.status >= 400 && e.status <= 500 && e.status !== 401 && e.status !== 408 && e.status !== 429;

// ---- Text that can't go where it was written ----

/** A new note of this account, as it is stored on this device. */
export const newNote = (init) => {
  const now = new Date().toISOString();
  return {
    id: crypto.randomUUID(),
    title: '',
    content: '',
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
    ...init,
    dirty: true,
  };
};

// Someone else's note this person can no longer write in -> the note of their own that has the unsent text.
const copies = new Map();
export const copyOf = (id) => copies.get(id);
export const forgetCopy = (id) => copies.delete(id);

/** Keeps the text of a note that can't be saved there any more as a note of this account's own: in the copy made for
 *  it before (copyOf), or a new one. Resolves to the copy's id, or null when nobody is signed in. */
export async function keepCopy(note, { title, content }) {
  if (!getToken()) return null;
  const text = { title: t('{title} (unsaved copy)', { title: (title || t('Untitled')).slice(0, 200) }), content };
  const had = copies.get(note.id);
  if (!had || !(await db.changeNote(had, (n) => n && { ...n, ...text, updated_at: new Date().toISOString(), dirty: true }))) {
    const copy = newNote(text);
    await db.putNote(copy);
    copies.set(note.id, copy.id);
  }
  emitNotesChanged();
  scheduleSync(500);
  return copies.get(note.id);
}

// The same, in a new copy: the note's earlier one, if there is one, has other words.
const keepNewCopy = (n) => (forgetCopy(n.id), keepCopy(n, n));

const textEdited = (n) => !n.encrypted && ((n.content || '') !== (n.base_content ?? '') || (n.title || '') !== (n.base_title ?? ''));

// What happens to a note the server refused:
// - lost access to someone else's note (403, 404, 409): unsent text is kept as a new note of this
//   account's own, and the shared one shows as it is now, or goes from this device when it can't be read either;
// - anything else (too large, invalid): the note stays unsent, marked with the reason, so the editor
//   can say so. It is tried again on the next sync, and the mark goes once it saves.
export async function keepRefused(n, e, guard = () => {}) {
  const lost = [403, 404, 409].includes(e.status) && n.permission && n.permission !== 'owner';
  if (!lost) {
    const sync_error = e.status === 500 ? t('the server had a problem with this note') : e.message || t('Not saved ({status})', { status: e.status });
    await db.changeNote(n.id, (now) => now && { ...now, sync_error });
    return;
  }
  n = (await db.getNote(n.id)) || n; // with what was typed since it was sent
  if (textEdited(n)) await keepNewCopy(n);
  const now = e.status === 403 && (await Api.getNote(n.id).catch(() => null));
  guard();
  if (now?.id) await db.putNote(withBase({ ...now, dirty: false }));
  else await db.deleteNoteLocal(n.id);
}

async function runSync() {
  if (!getToken() || signingOut() || accountChanged()) return;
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
        await keepRefused(n, e, guard);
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

// Tabs of the app take turns, so two of them don't send the same edit twice. A tab the browser put to sleep in the
// middle of a sync can't hold the others up for long: they then go ahead, which is safe (see changeNote in db.js),
// only wasteful.
const TURN_WAIT = 8000;
let turn = null;
async function inTurn(fn) {
  if (!globalThis.navigator?.locks) return fn();
  turn = new AbortController();
  const wait = setTimeout(() => turn.abort(), TURN_WAIT);
  let started = false;
  const run = () => {
    started = true;
    clearTimeout(wait);
    return fn();
  };
  try {
    return await navigator.locks.request('notes-sync', { signal: turn.signal }, run);
  } catch (e) {
    if (started) throw e;
    return run();
  }
}

export function sync() {
  if (running) {
    again = true;
    return running;
  }
  running = inTurn(runSync).finally(async () => {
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
  turn?.abort();
  await running?.catch(() => {});
  set({ status: 'idle', lastSync: null, error: null });
});
