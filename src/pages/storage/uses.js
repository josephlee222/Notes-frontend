// Where each uploaded file is used, put together from what the server found (used_in of GET /api/uploads?uses=1) and
// what only this device can see: locked notes while they are unlocked, and changes that haven't been synced yet. When
// the two disagree the file counts as used: a file that is taken for unused may be deleted.
import { isLocked, readText } from '../../lockedText';
import { byEdited } from '../../noteFields';
import { owns } from '../../notes';

// An upload's name is a UUID and an ending, in every address it has (either API origin, with or without ?w=).
const UUID = /[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}/gi;
const idsIn = (text) => new Set((text?.match(UUID) || []).map((id) => id.toLowerCase()));
const idOf = (file) => [...idsIn(file.filename)][0];

// Notes on the device are never changed, only replaced, so what was found in one holds for as long as it is there.
const known = new WeakMap();
async function filesIn(note) {
  if (!isLocked(note)) {
    if (!known.has(note)) known.set(note, idsIn(note.content));
    return known.get(note);
  }
  const text = await readText(note);
  return text && idsIn(`${text.content}\n${note.unsent?.text.content || ''}`);
}

const placeOf = (n) => ({
  type: 'note',
  id: n.id,
  title: isLocked(n) ? '' : n.title,
  locked: isLocked(n),
  trashed: !!n.deleted,
  shared: !n.deleted && (!owns(n) || !!n.share_id || n.collaborator_count > 0),
});

/** Looks through the notes on this device, and the files on their way into one (`waiting`, see uploads/store.js): one that
 *  is uploaded may still wait for its note, because that is in Trash or locked. Resolves to { in: file id -> [note], last edited first, notes: note id -> its files, unsent: ids
 *  of notes with changes the server doesn't have, locked: how many are locked, closed: those that can't be read now }. */
export async function lookThrough(notes, waiting = []) {
  const found = { in: new Map(), notes: new Map(), unsent: new Set(), locked: 0, closed: 0 };
  for (const n of [...notes].sort(byEdited)) {
    const files = await filesIn(n);
    if (isLocked(n)) found.locked++;
    if (!files) {
      found.closed++;
      continue;
    }
    found.notes.set(n.id, files);
    if (n.dirty) found.unsent.add(n.id);
    for (const id of files) found.in.set(id, [...(found.in.get(id) || []), placeOf(n)]);
  }
  for (const { noteId, res } of waiting) {
    const n = res && notes.find((note) => note.id === noteId);
    for (const id of n ? idsIn(res.url) : []) if (!found.notes.get(n.id)?.has(id)) found.in.set(id, [...(found.in.get(id) || []), placeOf(n)]);
  }
  return found;
}

/**
 * The places a file is used in: the server's (app/file_uses.py) and this device's. Notes the person can open come
 * first. "history" is a note's earlier versions: it only counts for a file that is nowhere else.
 */
export function placesOf(file, device) {
  const id = idOf(file);
  const here = device.in.get(id) || [];
  const theirs = file.used_in
    .filter((p) => !(p.type === 'note' && here.some((n) => n.id === p.id)))
    // Taken out of the note on this device, which the server hears of with the next sync.
    .map((p) => (p.type === 'note' && device.unsent.has(p.id) && device.notes.has(p.id) ? { ...p, type: 'history' } : p));
  const all = [...here.map((n) => ({ ...n, shared: n.shared || file.used_in.some((p) => p.id === n.id && p.shared) })), ...theirs];
  const now = all.filter((p) => p.type !== 'history');
  return now.length ? now.sort((a, b) => a.trashed - b.trashed || 0) : all;
}

/** Whether a file is in use: 'used', 'unused', or 'maybe' when there are locked notes that can't be looked at. */
export const stateOf = (places, device) => (places.some((p) => p.type !== 'history') ? 'used' : device.closed ? 'maybe' : 'unused');
