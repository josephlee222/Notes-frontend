import * as db from './db';
import { emitNotesChanged, scheduleSync } from './sync';

const now = () => new Date().toISOString();

export async function createNote(init = {}) {
  const t = now();
  const note = {
    id: crypto.randomUUID(),
    title: '',
    content: '',
    pinned: false,
    deleted: false,
    tags: [],
    folder: null,
    reminder_at: null,
    created_at: t,
    updated_at: t,
    ...init,
    dirty: true,
  };
  await db.putNote(note);
  emitNotesChanged();
  if (init.title || init.content) scheduleSync();
  return note;
}

export async function updateNote(id, patch) {
  const existing = await db.getNote(id);
  if (!existing) return null;
  const note = { ...existing, ...patch, updated_at: now(), dirty: true };
  await db.putNote(note);
  emitNotesChanged();
  scheduleSync();
  return note;
}

export async function deleteNote(id) {
  return updateNote(id, { deleted: true, deleted_at: now() });
}

export async function restoreNote(id) {
  return updateNote(id, { deleted: false, deleted_at: null });
}

// Delete forever. Works offline: the note is hidden now and removed from the server on next sync.
export async function purgeNote(id) {
  const existing = await db.getNote(id);
  if (!existing) return;
  await db.putNote({ ...existing, purge: true, dirty: true });
  emitNotesChanged();
  scheduleSync(200);
}

export async function allNotes() {
  const all = await db.getAllNotes();
  return all.filter((n) => !n.purge);
}

export async function listNotes() {
  const all = await allNotes();
  return all
    .filter((n) => !n.deleted)
    .sort((a, b) => (b.pinned - a.pinned) || b.updated_at.localeCompare(a.updated_at));
}

export async function listTrash() {
  const all = await allNotes();
  return all
    .filter((n) => n.deleted)
    .sort((a, b) => (b.deleted_at || b.updated_at).localeCompare(a.deleted_at || a.updated_at));
}

export function collectLabels(notes) {
  const tags = new Map();
  const folders = new Map();
  for (const n of notes || []) {
    for (const t of n.tags || []) tags.set(t, (tags.get(t) || 0) + 1);
    if (n.folder) folders.set(n.folder, (folders.get(n.folder) || 0) + 1);
  }
  const sort = (m) => [...m.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([name, count]) => ({ name, count }));
  return { tags: sort(tags), folders: sort(folders) };
}
