import * as db from './db';
import { encryptNote, getDek } from './lock';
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
    archived: false,
    color: null,
    is_template: false,
    locked: false,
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
    .filter((n) => !n.deleted && !n.is_template)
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

export async function listTemplates() {
  const all = await allNotes();
  return all.filter((n) => !n.deleted && n.is_template).sort((a, b) => (a.title || '').localeCompare(b.title || ''));
}

export const NOTE_COLORS = {
  red: { light: '#fde2e1', dark: '#5c2b29' },
  amber: { light: '#fff1c2', dark: '#5c4a14' },
  green: { light: '#e2f5d8', dark: '#2f4a2a' },
  teal: { light: '#d6f3ef', dark: '#1f4744' },
  blue: { light: '#dde9fb', dark: '#273b5a' },
  purple: { light: '#ece2fb', dark: '#40305a' },
  grey: { light: '#e8e8e8', dark: '#3a3a3a' },
};
export const noteColor = (c, mode) => (c && NOTE_COLORS[c] ? NOTE_COLORS[c][mode === 'dark' ? 'dark' : 'light'] : null);

// Encrypt notes that were locked before encryption existed. Runs after each unlock.
export async function migrateLockedNotes() {
  if (!getDek()) return 0;
  const all = await allNotes();
  let n = 0;
  for (const note of all) {
    if (!note.locked || note.encrypted || note.permission === 'view') continue;
    const encrypted = await encryptNote({ title: note.title || '', content: note.content || '' });
    await updateNote(note.id, { title: '', content: '', encrypted });
    n++;
  }
  return n;
}
