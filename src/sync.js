import { Api, ApiError, getToken } from './api';
import * as db from './db';
import { liveCovers, liveUnsent } from './liveSessions';
import { accountChanged, onSignOut, sessionEpoch, signingOut } from './session';
import { t } from './i18n';
import { reconcile, settled } from './lockedText';
import { carry, changedSettings, edit, editedAt, settingsOf } from './noteFields';

const listeners = new Set();
let state = { status: 'idle', lastSync: null, error: null };
let running = null;
let again = false;

function set(patch) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l(state));
}

export const getSyncState = () => state;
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

const trashListeners = new Set();
/** fn(notes) runs after a sync in which words written here went into notes that are in Trash, because they were put
 *  there on another device. */
export function onWrittenInTrash(fn) {
  trashListeners.add(fn);
  return () => trashListeners.delete(fn);
}

const goneNote = (n) => !!(n.purged || n.deleted);
const mineOf = (n) => JSON.stringify([!!n.pinned, !!n.archived, n.color || null, n.tags || [], !!n.locked, !!n.is_template, n.reminder_at || null, n.reminder_repeat || null]);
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
    ...settingsOf(n),
    folder: null,
    locked: !!n.locked,
    encrypted: n.encrypted || null,
    created_at: n.created_at,
    updated_at: n.updated_at,
    edited_at: editedAt(n),
    base_settings: n.base_settings, // see noteFields.js
    settings_at: n.settings_at,
  };
}

// Every note on this device carries the text its own text was made from and that the server has too (base_title and
// base_content, or base_encrypted for a locked note). It goes up with an edit, so the server can tell what was changed
// here from what others changed. It only ever moves together with the text: when the server's text is stored here
// (withBase), and when the server has answered an edit (storeAnswer).
const baseOf = (n) =>
  n.encrypted
    ? { base_encrypted: n.encrypted, base_title: undefined, base_content: undefined }
    : { base_encrypted: undefined, base_title: n.title || '', base_content: n.content || '' };
export const withBase = (n) => ({ ...n, ...baseOf(n) });

// Whether this device's text of a note says something the server's (as far as this device knows) doesn't.
const textEdited = (n) =>
  n.encrypted || n.base_encrypted ? n.encrypted !== n.base_encrypted : (n.content || '') !== (n.base_content ?? '') || (n.title || '') !== (n.base_title ?? '');

// The settings in the server's answer to a note that was sent as n, with those changed here since then (now) on top.
const answered = (n, now, stored) => {
  const theirs = { ...settingsOf(stored), deleted_at: stored.deleted_at };
  return { ...theirs, ...carry(theirs, n, now), base_settings: settingsOf(stored), sync_error: undefined, permission: stored.permission || now.permission };
};

// Stores the server's answer to a note that was sent (n, as it was then). If it was edited again meanwhile, those
// edits stay to be sent next, now made from the text that was sent. Not from the answer: that may hold someone else's
// words too, and without them the next edit would look like it deletes them.
// withText: the note's text went along. If a live session carries it instead, this device's text and its base stay as
// they are, unsent, until the server has all of it.
function storeAnswer(n, stored, withText) {
  return db.changeNote(n.id, (now) => {
    if (!now) return undefined;
    if (now.updated_at !== n.updated_at || now.purge) {
      // Another tab went on while this one waited: the note has newer answers by now, and a base to go with them.
      if (!now.dirty) return undefined;
      if (!withText || liveCovers(n.id)) return { ...now, ...answered(n, now, stored) };
      if (['base_title', 'base_content', 'base_encrypted'].some((k) => now[k] !== n[k])) return undefined;
      return { ...now, ...answered(n, now, stored), ...baseOf(n), sent_hashes: undefined };
    }
    if (stored.purged) return null;
    if (withText || !(liveCovers(n.id) ? liveUnsent(n.id) : textEdited(now))) return withBase({ ...stored, dirty: false });
    scheduleSync(3000);
    const { title, content, base_title, base_content, edited_at } = now;
    return { ...stored, title, content, base_title, base_content, edited_at, base_settings: settingsOf(stored), dirty: true };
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
const PERSONAL = ['pinned', 'archived', 'color', 'tags', 'reminder_at', 'reminder_repeat'];

// Text from before this device heard that the note was locked elsewhere, or a locked note edited on two devices.
const needsKey = () => new ApiError(t('it was also changed on another device and has to be unlocked here first'), 409);

// Puts fields in the note if it is still as it was read; undefined when it was edited again (the next sync sees to it).
async function replace(n, fields) {
  let same = false;
  const now = await db.changeNote(n.id, (s) => {
    same = s?.updated_at === n.updated_at;
    return same ? { ...s, ...fields } : undefined;
  });
  return same ? now : undefined;
}

async function pushNote(n, guard) {
  if (n.unsent && !n.purge) {
    let fields = await settled(n);
    if (!fields) {
      // The lock may have been removed there again: then it doesn't take the key.
      const theirs = withBase(await Api.getNote(n.id));
      guard();
      if (theirs.encrypted || theirs.purged) throw needsKey();
      const mine = n.base_settings ? carry(theirs, n.base_settings, n) : null;
      fields = { ...theirs, ...(await settled({ ...theirs, unsent: n.unsent })), ...mine, edited_at: editedAt(n), base_settings: settingsOf(theirs) };
    }
    n = await replace(n, fields);
    if (!n) return;
  }
  for (let tries = 0; ; tries++) {
    try {
      return await send(n, guard);
    } catch (e) {
      // The server has another text than the one this was made from, and can't merge the two (locked notes).
      const theirs = e.code === 'note_conflict' && e.data?.note;
      if (!theirs || tries > 2) throw e;
      const fields = await reconcile(n, theirs);
      guard();
      if (!fields) throw needsKey();
      const updated_at = new Date(Math.max(Date.now(), Date.parse(theirs.updated_at) + 1)).toISOString();
      n = await replace(n, { ...withBase(theirs), base_settings: settingsOf(theirs), sent_hashes: undefined, sync_error: undefined, ...fields, updated_at, dirty: true });
      if (!n) return;
      if (n.unsent) throw needsKey();
    }
  }
}

// A new note that was left empty before it went up: there is nothing to delete on the server. (sent_hashes tells of texts
// it was sent, also when the answer got lost. Without HTTPS there are none.)
const neverSent = (n) => !n.permission && !n.sent_hashes && !n.title && !n.content && !n.encrypted && !!crypto.subtle;

// Resolves to the note when what was written in it here turns out to be in Trash with it, see onWrittenInTrash.
async function send(n, guard) {
  if (n.permission === 'view') {
    // View access: only this person's own settings can change. The server takes these as they are, so what this device
    // didn't change stays out: it may have been changed on another one.
    const payload = toPayload(n);
    const changed = n.base_settings ? changedSettings(n.base_settings, n) : PERSONAL;
    const stored = await Api.patchMine(n.id, Object.fromEntries(PERSONAL.filter((k) => changed.includes(k)).map((k) => [k, payload[k]])));
    guard();
    await storeAnswer(n, stored, true);
    return;
  }
  if (n.purge) {
    if (!neverSent(n)) {
      await Api.purgeNote(n.id, !!n.deleted).catch((e) => {
        if (e.status !== 404 && e.status !== 403) throw e;
      });
      guard();
    }
    await db.deleteNoteLocal(n.id);
    return;
  }
  const payload = toPayload(n);
  if (n.permission && n.permission !== 'owner') OWNER_ONLY.forEach((k) => delete payload[k]);
  // A note open in live editing gets its text saved by the live session; sending it here too
  // could overwrite someone else's newer typing. (When it was locked just now, that session is about to end.)
  const withText = !liveCovers(n.id) || !!n.encrypted;
  if (!withText) {
    delete payload.title;
    delete payload.content;
  } else if (n.base_encrypted || typeof n.base_content === 'string') {
    // The text this edit started from, so the server can merge instead of overwriting newer edits.
    if (n.base_encrypted) payload.base_encrypted = await textHash(n.base_encrypted);
    else {
      payload.base_content = n.base_content;
      payload.base_title = n.base_title ?? '';
    }
    if (n.sent_hashes) payload.sent_hashes = n.sent_hashes;
    const hash = await textHash(n.encrypted || n.content || '');
    // (A device whose storage is full still sends what it has.)
    if (hash) await db.changeNote(n.id, (now) => now && { ...now, sent_hashes: [...(now.sent_hashes || []).filter((h) => h !== hash).slice(-4), hash] }).catch(() => {});
    guard();
  }
  const stored = await Api.putNote(payload);
  guard();
  // Deleted forever on another device while it was edited here, or put in Trash by the person it belongs to: what was
  // written since is kept, with what was typed while this was under way.
  if (stored?.purged || (stored?.deleted && stored.permission && stored.permission !== 'owner')) {
    n = (await db.getNote(n.id)) || n;
    await keepEdit(n);
    guard();
    // All of it is in the copy: nothing is left to send here, whoever carried the text (a live session, maybe).
    await db.changeNote(n.id, (now) => (now?.updated_at !== n.updated_at ? undefined : stored.purged ? null : withBase({ ...stored, dirty: false })));
    return;
  }
  await storeAnswer(n, stored || n, withText);
  // Words that go into a note in Trash give it the same deleted_at and edited_at. When their first answer got lost and
  // the note was put there with them, its deleted_at is later: then there is nothing to tell.
  const wentIn = stored?.deleted && !n.deleted && withText && textEdited(n) && stored.deleted_at === stored.edited_at;
  return wentIn ? stored : undefined;
}

// ---- Many notes at once ----

// Notes in which only settings were changed since the server last had them, and notes deleted from Trash, go up
// together: a label renamed in 300 notes is two requests. (sent_hashes: the server may have a text this device took
// back since. permission: a new note has none until the server has answered.)
const settingsOnly = (n) =>
  !n.purge && !n.unsent && !n.sent_hashes && !!n.permission && !!n.base_settings && (n.permission === 'view' || !textEdited(n)) && changedSettings(n.base_settings, n).length > 0;
const settingsItem = (n) => {
  const pick = (from) => Object.fromEntries(changedSettings(n.base_settings, n).map((k) => [k, from[k]]));
  return { id: n.id, ...pick(settingsOf(n)), base_settings: pick(n.base_settings), settings_at: n.settings_at };
};
const storeSettings = (now, n, stored) => {
  if (!now.dirty) return undefined;
  if (now.updated_at !== n.updated_at || now.purge) return { ...now, ...answered(n, now, stored) };
  return { ...now, ...stored, base_settings: undefined, settings_at: undefined, sync_error: undefined, dirty: false };
};

const BATCH = 200;
/** request(notes) resolves to { notes }: the ones the server took, for each of which store(now, sent, answer) works
 *  out what this device keeps. Resolves to the ids of those. The others are left for pushNote, which knows what to do
 *  about each reason (no access any more, say); all of them, when the server doesn't know the request yet. */
async function pushTogether(notes, guard, request, store, notStored) {
  const done = new Set();
  for (let i = 0; i < notes.length; i += BATCH) {
    const sent = new Map(notes.slice(i, i + BATCH).map((n) => [n.id, n]));
    const res = await request([...sent.values()]).catch((e) => {
      if (!refusedNote(e)) throw e;
    });
    guard();
    if (!res?.notes) break;
    const got = new Map(res.notes.map((n) => [n.id, n]));
    await db.changeNotes([...got.keys()], (now) => now && store(now, sent.get(now.id), got.get(now.id))).catch(notStored);
    got.forEach((_, id) => done.add(id));
  }
  return done;
}

// The server answered and said no to this note, or stumbled over it (500), as opposed to being unreachable, overloaded
// or the session having ended, which stop the whole sync and are retried later.
export const refusedNote = (e) => e?.status >= 400 && e.status <= 500 && e.status !== 401 && e.status !== 408 && e.status !== 429;

// ---- Text that can't go where it was written ----

/** A new note of this account, as it is stored on this device. */
export const newNote = (init) => {
  const now = new Date().toISOString();
  const note = {
    id: crypto.randomUUID(),
    title: '',
    content: '',
    pinned: false,
    deleted: false,
    tags: [],
    reminder_at: null,
    reminder_repeat: null,
    archived: false,
    color: null,
    is_template: false,
    locked: false,
    base_title: '', // what the server has of it so far
    base_content: '',
    created_at: now,
    updated_at: now,
    edited_at: now,
    ...init,
    dirty: true,
  };
  return { ...note, base_settings: settingsOf(note) }; // what the server has once it gets there
};

// Someone else's note this person can no longer write in -> the note of their own that has the unsent text.
const copies = new Map();
export const copyOf = (id) => copies.get(id);
export const forgetCopy = (id) => copies.delete(id);

/** Keeps the text of a note that can't be saved there any more as a note of this account's own: in the copy made for
 *  it before (copyOf), or a new one. Resolves to the copy's id, or null when this account isn't signed in any more. */
export async function keepCopy(note, { title, content, encrypted }) {
  if (!getToken() || accountChanged()) return null;
  const text = encrypted
    ? { title: '', content: '', locked: true, encrypted }
    : { title: t('{title} (unsaved copy)', { title: (title || t('Untitled')).slice(0, 200) }), content };
  const had = copies.get(note.id);
  if (!had || !(await db.changeNote(had, (n) => n && edit(n, text)))) {
    const copy = newNote(text);
    await db.putNote(copy);
    copies.set(note.id, copy.id);
  }
  emitNotesChanged();
  scheduleSync(500);
  return copies.get(note.id);
}

// The same for a note's unsent text, if there is any, in a new copy: the note's earlier one has other words.
async function keepEdit(n) {
  if (!textEdited(n) || !(n.title || n.content || n.encrypted)) return;
  forgetCopy(n.id);
  await keepCopy(n, n);
}

// What happens to a note the server refused:
// - lost access to someone else's note (403, 404, 409): unsent text is kept as a new note of this
//   account's own, and the shared one shows as it is now, or goes from this device when it can't be read either;
// - anything else (too large, invalid): the note stays unsent, marked with the reason, so the editor
//   can say so. It is tried again on the next sync, and the mark goes once it saves.
export async function keepRefused(n, e, guard = () => {}) {
  const lost = [403, 404, 409].includes(e.status) && n.permission && n.permission !== 'owner';
  if (!lost) {
    const sync_error = e.status === 500 ? t('the server had a problem with this note') : e.message || t('Not saved ({status})', { status: e.status });
    await db.changeNote(n.id, (now) => (now && now.sync_error !== sync_error ? { ...now, sync_error } : undefined));
    return;
  }
  n = (await db.getNote(n.id)) || n; // with what was typed since it was sent
  await keepEdit(n);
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
  const inTrash = [];
  try {
    const dirty = await db.getDirtyNotes();
    const sent = new Map(); // note id -> what sending it up amounted to (see changeType)
    let unstored = null; // why this device couldn't store an answer (it is full, say): the other notes still go up
    const notStored = (e) => void (unstored = e);
    const done = [
      await pushTogether(dirty.filter(settingsOnly), guard, (notes) => Api.putSettings(notes.map(settingsItem)), storeSettings, notStored),
      await pushTogether(dirty.filter((n) => n.purge && n.deleted), guard, (notes) => Api.purgeNotes(notes.map((n) => n.id)), () => null, notStored),
    ];
    for (const n of dirty) {
      guard();
      // One note the server refuses must not hold back the others (or the download below).
      try {
        const binned = done.some((ids) => ids.has(n.id)) ? null : await pushNote(n, guard);
        if (binned) inTrash.push(binned);
        // (What this person may do with a note comes from the server, the first time it answers.)
        sent.set(n.id, n.purge || n.deleted ? 'deleted' : n.permission ? 'updated' : 'created');
      } catch (e) {
        if (e !== SIGNED_OUT && e.status === undefined) {
          unstored = e;
          continue;
        }
        if (e === SIGNED_OUT || !refusedNote(e)) throw e;
        guard();
        await keepRefused(n, e, guard);
      }
    }
    if (unstored) throw unstored;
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
    // Shown as the details of "Something went wrong on the server", so the number says more than the same words again.
    const error = e.status >= 500 ? t('Request failed ({status})', { status: e.status }) : e.message;
    // No answer at all: offline if the device says so, otherwise the server can't be reached.
    set({ status: e.status === 0 ? (navigator.onLine ? 'unreachable' : 'offline') : 'error', error });
  } finally {
    if (epoch === sessionEpoch()) {
      emitNotesChanged();
      if (inTrash.length) trashListeners.forEach((fn) => fn(inTrash));
    }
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
