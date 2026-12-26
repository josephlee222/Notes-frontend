import * as db from './db';
import { encryptNote, getDek } from './lock';
import { emitNotesChanged, scheduleSync } from './sync';
import { locale } from './i18n';

const now = () => new Date().toISOString();
// The time of an edit: always later than the version it changes, also when this device's clock runs behind (the
// server ignores the settings in an edit that looks older than what it has).
const after = (n) => new Date(Math.max(Date.now(), (Date.parse(n.updated_at) || 0) + 1)).toISOString();

export async function createNote(init = {}) {
  const t = now();
  const note = {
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

/** patch: the fields to change, or a function that works them out from the note as it is now (anything that adds to
 *  or edits a text should: the note may have changed since it was read), or gives null to leave it alone.
 *  Resolves to the new note, or null when nothing was changed. */
export async function updateNote(id, patch) {
  let changed = false;
  const note = await db.changeNote(id, (n) => {
    const fields = n && (typeof patch === 'function' ? patch(n) : patch);
    if (!fields) return undefined;
    changed = true;
    return { ...n, ...fields, updated_at: after(n), dirty: true };
  });
  if (!changed) return null;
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
  if (!(await db.changeNote(id, (n) => n && { ...n, purge: true, dirty: true }))) return;
  emitNotesChanged();
  scheduleSync(200);
}

// These lists are worked out once per change to the notes on this device and shared by everyone who
// asks (see db.derived), so asking again after a change event that changed nothing returns the same
// array and React skips the render. Treat them as read-only.
const visible = (all) => all.filter((n) => !n.purge);

export function allNotes() {
  return db.derived('all', visible);
}

const LISTS = {
  notes: (all) =>
    visible(all)
      .filter((n) => !n.deleted && !n.is_template)
      .sort((a, b) => (b.pinned - a.pinned) || b.updated_at.localeCompare(a.updated_at)),
  trash: (all) =>
    visible(all)
      .filter((n) => n.deleted)
      .sort((a, b) => (b.deleted_at || b.updated_at).localeCompare(a.deleted_at || a.updated_at)),
  templates: (all) => {
    const lang = locale();
    return visible(all)
      .filter((n) => !n.deleted && n.is_template)
      .sort((a, b) => (a.title || '').localeCompare(b.title || '', lang));
  },
};

export const listNotes = () => db.derived('notes', LISTS.notes);
export const listTrash = () => db.derived('trash', LISTS.trash);

/** One of the lists above ('notes', 'trash', 'templates') right now, or undefined if the notes aren't in memory yet. */
export const listNow = (kind) => db.derivedNow(kind, LISTS[kind]);

// Labels are case-insensitive and can nest with "/" (e.g. "Work/Projects").
export const labelKey = (t) => (t || '').trim().toLowerCase();
/** A label as typed: Japanese and Chinese keyboards write ／ for the / that nests one label in another. */
export const typedLabel = (text) => text.replaceAll('／', '/');

export function addLabel(tags, label) {
  const l = (label || '').trim().replace(/\s*\/\s*/g, '/').replace(/^\/+|\/+$/g, '');
  if (!l) return tags || [];
  const list = tags || [];
  return list.some((t) => labelKey(t) === labelKey(l)) ? list : [...list, l];
}

export function dedupeLabels(tags) {
  return (tags || []).reduce((acc, t) => addLabel(acc, t), []);
}

// True when a note has the label or one nested under it.
export function hasLabel(note, label) {
  const k = labelKey(label);
  return (note.tags || []).some((t) => {
    const tk = labelKey(t);
    return tk === k || tk.startsWith(`${k}/`);
  });
}

const extraKey = 'notes.extraLabels';
export function getExtraLabels() {
  try {
    return JSON.parse(localStorage.getItem(extraKey) || '[]');
  } catch {
    return [];
  }
}
export function setExtraLabels(list) {
  localStorage.setItem(extraKey, JSON.stringify(dedupeLabels(list)));
  emitNotesChanged();
}

// Returns labels as a flat, sorted list with depth, so the drawer can indent nested ones.
export function collectLabels(notes) {
  const map = new Map();
  const touch = (name, add) => {
    const parts = name.split('/').filter(Boolean);
    for (let i = 1; i <= parts.length; i++) {
      const path = parts.slice(0, i).join('/');
      const k = labelKey(path);
      const cur = map.get(k) || { name: path, count: 0, depth: i - 1, leaf: parts[i - 1] };
      if (i === parts.length) cur.count += add;
      map.set(k, cur);
    }
  };
  for (const n of notes || []) for (const t of dedupeLabels(n.tags)) touch(t, 1);
  for (const t of getExtraLabels()) touch(t, 0);
  const lang = locale();
  const tags = [...map.values()].sort((a, b) => a.name.localeCompare(b.name, lang, { sensitivity: 'base' }));
  return { tags };
}

// Rename a label (and anything nested under it) across all notes.
export async function renameLabel(from, to) {
  const fk = labelKey(from);
  const all = await allNotes();
  for (const n of all) {
    if (n.permission === 'view' || !(n.tags || []).some((t) => labelKey(t) === fk || labelKey(t).startsWith(`${fk}/`))) continue;
    const tags = dedupeLabels(
      (n.tags || []).map((t) => (labelKey(t) === fk ? to : labelKey(t).startsWith(`${fk}/`) ? to + t.slice(from.length) : t)).filter(Boolean),
    );
    await updateNote(n.id, { tags });
  }
  setExtraLabels(getExtraLabels().map((t) => (labelKey(t) === fk ? to : t)).filter(Boolean));
}

export async function deleteLabel(label) {
  const k = labelKey(label);
  const all = await allNotes();
  for (const n of all) {
    if (n.permission === 'view' || !(n.tags || []).some((t) => labelKey(t) === k)) continue;
    await updateNote(n.id, { tags: n.tags.filter((t) => labelKey(t) !== k) });
  }
  setExtraLabels(getExtraLabels().filter((t) => labelKey(t) !== k));
}

// Folders were merged into labels: move any folder onto the note's labels. Safe to run repeatedly.
export async function migrateFolders() {
  const all = await allNotes();
  let n = 0;
  for (const note of all) {
    const dup = (note.tags || []).length !== dedupeLabels(note.tags).length;
    if (!note.folder && !dup) continue;
    if (note.permission === 'view') continue;
    // Nudge updated_at by 1 ms so the server accepts it without moving the note to the top of the list.
    await db.changeNote(note.id, (now) => now && {
      ...now,
      tags: addLabel(dedupeLabels(now.tags), now.folder || ''),
      folder: null,
      updated_at: new Date((Date.parse(now.updated_at) || 0) + 1).toISOString(),
      dirty: true,
    });
    n++;
  }
  if (n) {
    emitNotesChanged();
    scheduleSync(500);
  }
  return n;
}

export const listTemplates = () => db.derived('templates', LISTS.templates);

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
