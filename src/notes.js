import * as db from './db';
import { emitNotesChanged, newNote, scheduleSync } from './sync';
import { byEdited, carry, edit, labelKey } from './noteFields';
import { locale } from './i18n';

export { labelKey };

export const owns = (n) => !n.permission || n.permission === 'owner';
/** Whether this person can still write in the stored note. In Trash, its owner can; anyone else has lost it. */
export const writable = (n) => !!n && !n.purge && n.permission !== 'view' && (!n.deleted || owns(n));

/** A note made just now that nothing was ever put in: lists leave it out. (One that was emptied shows: its History has
 *  the text.) */
export const untouched = (n) => !n.title && !n.content && !n.encrypted && n.updated_at === n.created_at;

/** What the server keeps of a note's title, and the most labels and characters of one label. */
export const TITLE_MAX = 255;
export const LABEL_MAX = 255;
export const LABELS_MAX = 50;

/** A title that is too long, as [title, what goes at the top of the text]. Cut between words when it can be. */
export function fitTitle(title) {
  if (title.length <= TITLE_MAX) return [title, ''];
  const space = title.lastIndexOf(' ', TITLE_MAX);
  let at = space > TITLE_MAX - 60 ? space : TITLE_MAX;
  if (/[\uD800-\uDBFF]/.test(title[at - 1])) at--; // not through the middle of a character
  return [title.slice(0, at).trimEnd(), title.slice(at).trimStart()];
}
export const aboveText = (rest, content) => (rest && content ? `${rest}\n\n${content}` : rest || content);

export async function createNote(init = {}) {
  const [title, rest] = fitTitle(init.title || '');
  const note = newNote({ ...init, title, content: aboveText(rest, init.content || '') });
  await db.putNote(note);
  emitNotesChanged();
  if (init.title || init.content) scheduleSync();
  return note;
}

const alike = (a, b) => a === b || (typeof a !== 'string' && JSON.stringify(a ?? null) === JSON.stringify(b ?? null));

// Changes notes in one go. Resolves to id -> [before, after] of those the patch was for. (A note that has all of the
// fields already is left alone: nothing to send, and it stays where it is.)
async function change(ids, patch, stored) {
  const done = new Map();
  await db.changeNotes(ids, (n) => {
    const fields = n && (typeof patch === 'function' ? patch(n) : patch);
    if (!fields) return undefined;
    const same = Object.keys(fields).every((k) => alike(n[k], fields[k]));
    const next = same ? undefined : edit(n, fields);
    done.set(n.id, [n, next || n]);
    return next;
  });
  if (done.size) {
    stored?.();
    emitNotesChanged();
    scheduleSync();
  }
  return done;
}

/** patch: the fields to change, or a function that works them out from the note as it is now (anything that adds to
 *  or edits a text should: the note may have changed since it was read), or gives null to leave it alone.
 *  Resolves to the new note, or null when nothing was changed. stored() runs as soon as it is stored, before the
 *  rest of the app hears of it. */
export const updateNote = async (id, patch, stored) => (await change([id], patch, stored)).get(id)?.[1] ?? null;

/** The same for the settings of many notes at once, which is as quick as for one. Resolves to { count, undo }: how many
 *  notes it was for, and a function that puts back what this changed in them and nothing else. */
export async function updateNotes(ids, patch) {
  const done = await change(ids, patch);
  const undo = () =>
    updateNotes([...done.keys()], (n) => {
      const [before, after] = done.get(n.id);
      return carry(n, after, before);
    });
  return { count: done.size, undo };
}

/** Trashing and restoring, for updateNote and updateNotes. In a shared note that is up to its owner. */
export const toTrash = (n) => (owns(n) ? { deleted: true, deleted_at: new Date().toISOString() } : null);
export const FROM_TRASH = { deleted: false, deleted_at: null };
export const deleteNote = (id) => updateNote(id, toTrash);
export const restoreNote = (id) => updateNote(id, FROM_TRASH);

// Delete forever. Works offline: the notes are hidden now and removed from the server on next sync.
export async function purgeNotes(ids) {
  await db.changeNotes(ids, (n) => n && { ...n, purge: true, dirty: true });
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
      .sort((a, b) => (b.pinned - a.pinned) || byEdited(a, b)),
  // (Someone else's note in their Trash shows nowhere: only they can restore it, and then it is back.)
  trash: (all) =>
    visible(all)
      .filter((n) => n.deleted && owns(n))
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

// Folders were merged into labels: move any folder onto the note's labels. Safe to run repeatedly.
export async function migrateFolders() {
  const old = (n) => (owns(n) && n.folder) || (n.tags || []).length !== dedupeLabels(n.tags).length;
  const ids = (await allNotes()).filter(old).map((n) => n.id);
  if (ids.length) await updateNotes(ids, (n) => ({ tags: addLabel(dedupeLabels(n.tags), n.folder || ''), folder: null }));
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
