// The text of locked notes, where two edits of one meet. The server can't read them, so what it does for other notes
// (merge an edit into what others changed meanwhile) is done here: it refuses an edit that wasn't made from what it
// has, with its note (409 note_conflict; Notes-backend app/locked.py), and reconcile() puts the two together.
//
// Without the key that has to wait. A locked note that was edited in two places stays unsent as it is. Text typed in a
// note that turned out to be locked on another device is kept in note.unsent, { base, text }, next to the locked note:
// on this device only, until the note is unlocked here (settled).
import { decryptNote, encryptNote, getDek } from './lock';
import { mergeNote, sameText } from './merge';
import { carry, editedAt, settingsOf } from './noteFields';

export const isLocked = (n) => !!(n.locked || n.encrypted);
export const textOf = (n) => ({ title: n.title || '', content: n.content || '' });
const readable = (text) => ({ ...textOf(text), locked: false, encrypted: null });
const sealed = async (text) => ({ title: '', content: '', locked: true, encrypted: await encryptNote(text) });

/** A note's { title, content }, or null when it is locked and can't be opened now. */
export async function readText(n) {
  if (!n.encrypted) return textOf(n);
  return decryptNote(n.encrypted).catch(() => null);
}

/** What typing in a note adds to its `unsent`: `seen` is the text it was typed on. */
export const keepUnsent = (unsent, seen, typed) => (unsent ? { base: unsent.base, text: mergeNote(seen, unsent.text, typed) } : { base: seen, text: typed });

/** The fields of a note with its unsent text in it, or null when it can't be opened now. */
export async function settled(n) {
  const text = await readText(n);
  if (!text || (n.encrypted && !getDek())) return null;
  const both = mergeNote(n.unsent.base, text, n.unsent.text);
  return { ...(n.encrypted ? await sealed(both) : both), unsent: undefined };
}

/** The server has something else (theirs) than what the edit n was made from: the fields that have both. null when
 *  that takes the key and it isn't here. */
export async function reconcile(n, theirs) {
  const wasLocked = !!n.base_encrypted;
  const mineLocked = !!n.encrypted;
  // Locking and unlocking count as edits too: who changed it decides.
  const lock = mineLocked !== wasLocked ? mineLocked : !!theirs.encrypted;
  const base = wasLocked ? null : { title: n.base_title || '', content: n.base_content || '' };
  const edited = mineLocked !== wasLocked || (mineLocked ? n.encrypted !== n.base_encrypted : !sameText(textOf(n), base));
  // (An edit from before the app kept a base for the settings: the later one has them all.)
  const settings = n.base_settings ? carry(theirs, n.base_settings, n) : n.updated_at >= theirs.updated_at ? { ...settingsOf(n), deleted_at: n.deleted_at } : {};
  if (!edited) return settings;
  settings.edited_at = [editedAt(n), editedAt(theirs)].sort()[1];
  const [from, mine, others] = await Promise.all([base || readText({ encrypted: n.base_encrypted }), readText(n), readText(theirs)]);
  if (theirs.encrypted && !mineLocked && !wasLocked && !(others && getDek())) return { ...settings, unsent: { base, text: textOf(n) } };
  if (!from || !mine || !others || (lock && !getDek())) return null;
  const both = mergeNote(from, others, mine);
  // Words that go into a note in Trash get their full time there: the server can only see from this that there are any.
  if (theirs.deleted && !sameText(both, others)) settings.edited_at = new Date().toISOString();
  return { ...settings, ...(lock ? await sealed(both) : readable(both)) };
}
