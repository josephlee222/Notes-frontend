// The files on their way to the server, kept on this device until they are in their note: a lost connection, a reload
// or a closed app doesn't lose them. queue.js sends them; this file is small and part of the start-up code, which only
// has to know how many there are.
//
// They have a database of their own. A new store in the notes' database would be a new version of it: that can't be
// opened while another window of the app has the old one open, and once it is, a window with an older app can't open it.
import { useSyncExternalStore } from 'react';
import { database } from '../database';

const FILES = 'files'; // what there is to say about each: { id, user, noteId, name, type, size, ... }, see queue.js
const BYTES = 'bytes'; // what is in it. (As bytes: a Blob is refused by Safari's private windows, for one.)
const run = database('cloud-notepad-files', 1, (db) => {
  db.createObjectStore(FILES, { keyPath: 'id' });
  db.createObjectStore(BYTES);
});

export const SHOW_FILES = 'notes:files';
/** Asks the app (App.jsx) to show the files that aren't in their note yet. */
export const showFiles = () => window.dispatchEvent(new Event(SHOW_FILES));

// ---- How many there are, in all windows of the app ----

let count = 0;
const listeners = new Set();
const channel = typeof BroadcastChannel === 'function' ? new BroadcastChannel('cloud-notepad-files') : null;

/** fn() runs when files were added or went, here or in another window. */
export function onFiles(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
export async function countFiles() {
  count = await run((db) => db.count(FILES)).catch(() => 0);
  listeners.forEach((fn) => fn());
  return count;
}
if (channel) channel.onmessage = countFiles;
const changed = () => {
  channel?.postMessage('');
  countFiles();
};
/** The number of files that aren't in their note yet. */
export const useFileCount = () => useSyncExternalStore(onFiles, () => count);

// ---- The files ----

const both = async (db, fn) => {
  const tx = db.transaction([FILES, BYTES], 'readwrite');
  await Promise.all([...fn(tx.objectStore(FILES), tx.objectStore(BYTES)), tx.done]);
};

export async function putFile(info, bytes) {
  await run((db) => both(db, (files, contents) => [files.put(info), contents.put(bytes, info.id)]));
  changed();
}
export async function dropFile(id) {
  await run((db) => both(db, (files, contents) => [files.delete(id), contents.delete(id)]));
  changed();
}
/** Signing out. */
export async function clearFiles() {
  await run((db) => both(db, (files, contents) => [files.clear(), contents.clear()]));
  changed();
}

/** Changes what is said about a file, worked out from what is stored now: fn(info) gives the new info, or null to leave
 *  it. Resolves to the info afterwards; undefined when the file is gone. */
export const changeFile = (id, fn) =>
  run(async (db) => {
    const tx = db.transaction(FILES, 'readwrite');
    const now = await tx.store.get(id);
    const next = now && fn(now);
    if (next) await tx.store.put(next);
    await tx.done;
    return next || now;
  });

export const allFiles = () => run((db) => db.getAll(FILES));
export const getFile = (id) => run((db) => db.get(FILES, id));
export const bytesOf = (id) => run((db) => db.get(BYTES, id));
