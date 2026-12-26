import { openDB } from 'idb';

let opened = null; // the connection, or the wait for it
const reopen = () => (opened = null);
function open() {
  opened ||= openDB('cloud-notepad', 1, {
    upgrade(db) {
      const notes = db.createObjectStore('notes', { keyPath: 'id' });
      notes.createIndex('dirty', 'dirty');
      db.createObjectStore('meta');
    },
    // The browser closed it (its storage process went away, or the site's data was cleared): open it again.
    terminated: reopen,
  });
  opened.catch(reopen);
  return opened;
}

/** Runs fn(connection). When the connection turns out to be closed (browsers don't always say so), nothing has been
 *  read or written yet, so it runs once more on a new one. */
async function withDb(fn) {
  const db = await open();
  try {
    return await fn(db);
  } catch (e) {
    if (e?.name !== 'InvalidStateError' && !/connection/i.test(e?.message || '')) throw e;
    reopen();
    return fn(await open());
  }
}

/** Rejects when this browser can't keep anything on the device. */
export const storageReady = () => withDb((db) => db.get('meta', 'owner'));

// ---- In-memory copy of the notes store -------------------------------------------------------
// The notes store is read once and then kept in memory: every write below goes to IndexedDB and
// to this copy, so lists, the editor and sync read notes without a database round trip. `version`
// goes up with every change, so lists derived from the notes are rebuilt only when something
// changed (see derived()). Other tabs are told about writes over a BroadcastChannel and re-read
// just those notes.

let mirror = null; // Map id -> note, or null until loaded
let loading = null;
let gen = 0; // bumped when the copy is thrown away, so a read that was in flight is not kept
let version = 0;
let allCache = { v: -1, list: [] };

function loadMirror() {
  if (mirror) return Promise.resolve(mirror);
  if (!loading) {
    const g = gen;
    loading = withDb((db) => db.getAll('notes'))
      .then((all) => {
        if (g !== gen) return loadMirror();
        mirror = new Map(all.map((n) => [n.id, n]));
        version++;
        return mirror;
      });
    loading.catch(() => (loading = null));
  }
  return loading;
}

function forget() {
  gen++;
  mirror = null;
  loading = null;
  version++;
}

/** Goes up whenever any note on this device changes. */
export const notesVersion = () => version;

/** A value computed from all notes, recomputed only after a change. */
const derivedCache = new Map();
export async function derived(key, compute) {
  await loadMirror();
  const hit = derivedCache.get(key);
  if (hit && hit.v === version) return hit.value;
  const value = compute(await getAllNotes());
  derivedCache.set(key, { v: version, value });
  return value;
}

// Tell other tabs which notes changed ('*' = all of them).
const channel = typeof BroadcastChannel === 'function' ? new BroadcastChannel('cloud-notepad-notes') : null;
const external = new Set();
const announce = (ids) => channel?.postMessage(ids);
/** fn() runs when another tab changed notes on this device. */
export function onExternalChange(fn) {
  external.add(fn);
  return () => external.delete(fn);
}
if (channel) {
  // Messages are gathered for a moment, so a sync that stores hundreds of notes in another tab
  // costs this tab one read and one update.
  let ids = null;
  let all = false;
  let timer = 0;
  const apply = async () => {
    timer = 0;
    const list = [...(ids || [])];
    const wipe = all;
    ids = null;
    all = false;
    if (wipe) forget();
    else if (mirror) {
      const m = mirror;
      const got = await withDb((db) => {
        const tx = db.transaction('notes');
        return Promise.all(list.map((id) => tx.store.get(id)));
      });
      if (mirror !== m) return; // thrown away meanwhile; the next read loads it fresh
      list.forEach((id, i) => (got[i] ? m.set(id, got[i]) : m.delete(id)));
      version++;
    }
    external.forEach((fn) => fn());
  };
  channel.onmessage = ({ data }) => {
    if (data === '*' || !Array.isArray(data)) all = true;
    else data.forEach((id) => (ids ||= new Set()).add(id));
    timer ||= setTimeout(apply, 60);
  };
}

/**
 * The same value as derived(), but only when it can be had without waiting (the notes are already
 * in memory); otherwise undefined. For a page shown again after being kept hidden (see useNotes),
 * which must show the latest notes in its first frame.
 */
export function derivedNow(key, compute) {
  if (!mirror) return undefined;
  const hit = derivedCache.get(key);
  if (hit && hit.v === version) return hit.value;
  if (allCache.v !== version) allCache = { v: version, list: [...mirror.values()] };
  const value = compute(allCache.list);
  derivedCache.set(key, { v: version, value });
  return value;
}

export async function getAllNotes() {
  const m = await loadMirror();
  if (allCache.v !== version) allCache = { v: version, list: [...m.values()] };
  return allCache.list;
}

export async function getNote(id) {
  return (await loadMirror()).get(id);
}

/** A note to show in a page's first frame: only when the notes are already in memory. (It isn't handed over with the
 *  address: the browser would keep its text there, also after the note is locked.) */
export function noteNow(id) {
  const n = mirror?.get(id);
  return n && !n.deleted && !n.purge ? n : null;
}

export async function putNote(note) {
  await loadMirror();
  await withDb((db) => db.put('notes', note));
  mirror?.set(note.id, note);
  version++;
  announce([note.id]);
  return note;
}

/**
 * One change to one or many notes, worked out from what the database holds right now: fn(note) returns the note to
 * store, null to delete it, or undefined to leave it alone. It runs inside the transaction that writes the results, so
 * a sync or another tab can't put something else there in between and have it overwritten. fn must not wait for
 * anything, or do anything but work out the note (it runs again if the first try doesn't get through). Resolves to
 * the notes as they are afterwards (undefined where there is none); rejects, with nothing changed, when they couldn't
 * be stored.
 */
export async function changeNotes(ids, fn) {
  await loadMirror();
  let now;
  let next;
  await withDb(async (db) => {
    const tx = db.transaction('notes', 'readwrite');
    now = await Promise.all(ids.map((id) => tx.store.get(id)));
    try {
      next = now.map((n) => fn(n));
    } catch (e) {
      tx.done.catch(() => {});
      tx.abort();
      throw e;
    }
    await Promise.all([...next.map((n, i) => (n === undefined ? null : n ? tx.store.put(n) : tx.store.delete(ids[i]))), tx.done]);
  });
  const written = ids.filter((id, i) => next[i] !== undefined);
  if (!written.length) return now;
  ids.forEach((id, i) => next[i] && mirror?.set(id, next[i]));
  ids.forEach((id, i) => next[i] === null && mirror?.delete(id));
  version++;
  announce(written);
  return next.map((n, i) => (n === undefined ? now[i] : n || undefined));
}
export const changeNote = async (id, fn) => (await changeNotes([id], fn))[0];

export async function deleteNoteLocal(id) {
  await loadMirror();
  await withDb((db) => db.delete('notes', id));
  mirror?.delete(id);
  version++;
  announce([id]);
}

/**
 * Stores notes from the server in one transaction: `notes` are written, entries with `purged` are
 * deleted. A note with unsent local edits (dirty) is left alone; the check is part of the
 * transaction, so an edit made while the server was answering is never overwritten. Returns how
 * many notes changed.
 */
export async function storeRemoteNotes(notes, prepare = (n) => n) {
  if (!notes.length) return 0;
  const m = await loadMirror();
  const written = await withDb(async (db) => {
    const tx = db.transaction('notes', 'readwrite');
    const here = await Promise.all(notes.map((n) => tx.store.get(n.id)));
    const todo = notes.filter((_, i) => !here[i]?.dirty).map((n) => (n.purged ? { id: n.id, purged: true } : prepare(n)));
    await Promise.all([...todo.map((n) => (n.purged ? tx.store.delete(n.id) : tx.store.put(n))), tx.done]);
    return todo;
  });
  if (mirror === m) written.forEach((n) => (n.purged ? m.delete(n.id) : m.set(n.id, n)));
  version++;
  announce(written.map((n) => n.id));
  return written.length;
}

/** Notes with edits not yet sent to the server (read from the in-memory copy, not the database). */
export async function getDirtyNotes() {
  return (await getAllNotes()).filter((n) => n.dirty);
}

export const getMeta = (key) => withDb((db) => db.get('meta', key));

export const setMeta = (key, value) => withDb((db) => db.put('meta', value, key));

export async function clearAll() {
  await withDb((db) => Promise.all([db.clear('notes'), db.clear('meta')]));
  forget();
  mirror = new Map();
  announce('*');
}

// Drop everything except unsynced edits and forget the sync bookmark, so the next sync downloads the
// account's notes again from scratch.
export async function rebuildKeepingUnsynced() {
  await withDb(async (db) => {
    const tx = db.transaction(['notes', 'meta'], 'readwrite');
    const notes = tx.objectStore('notes');
    for (const n of await notes.getAll()) if (!n.dirty) await notes.delete(n.id);
    await tx.objectStore('meta').delete('since');
    await tx.objectStore('meta').delete('trashBackfilled');
    await tx.done;
  });
  forget();
  announce('*');
}
