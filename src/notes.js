import * as db from './db';
import { emitNotesChanged, scheduleSync } from './sync';

const now = () => new Date().toISOString();

export async function createNote() {
  const t = now();
  const note = {
    id: crypto.randomUUID(),
    title: '',
    content: '',
    pinned: false,
    deleted: false,
    created_at: t,
    updated_at: t,
    dirty: true,
  };
  await db.putNote(note);
  emitNotesChanged();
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
  return updateNote(id, { deleted: true });
}

export async function restoreNote(id) {
  return updateNote(id, { deleted: false });
}

export async function listNotes() {
  const all = await db.getAllNotes();
  return all
    .filter((n) => !n.deleted)
    .sort((a, b) => (b.pinned - a.pinned) || b.updated_at.localeCompare(a.updated_at));
}
