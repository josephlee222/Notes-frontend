import { openDB } from 'idb';

const dbPromise = openDB('cloud-notepad', 1, {
  upgrade(db) {
    const notes = db.createObjectStore('notes', { keyPath: 'id' });
    notes.createIndex('dirty', 'dirty');
    db.createObjectStore('meta');
  },
});

export async function getAllNotes() {
  const db = await dbPromise;
  return db.getAll('notes');
}

export async function getNote(id) {
  const db = await dbPromise;
  return db.get('notes', id);
}

export async function putNote(note) {
  const db = await dbPromise;
  await db.put('notes', note);
  return note;
}

export async function deleteNoteLocal(id) {
  const db = await dbPromise;
  await db.delete('notes', id);
}

export async function getDirtyNotes() {
  const db = await dbPromise;
  const all = await db.getAll('notes');
  return all.filter((n) => n.dirty);
}

export async function getMeta(key) {
  const db = await dbPromise;
  return db.get('meta', key);
}

export async function setMeta(key, value) {
  const db = await dbPromise;
  await db.put('meta', value, key);
}

export async function clearAll() {
  const db = await dbPromise;
  await db.clear('notes');
  await db.clear('meta');
}
