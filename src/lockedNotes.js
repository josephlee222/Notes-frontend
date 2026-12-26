// Locking, unlocking and opening notes on this device. Encrypting takes a moment in which a sync or another tab can
// change the note, so each of these looks again before it stores the result, and starts over if it did.
import { changeNote, getNote } from './db';
import { decryptNote, encryptNote, getDek, hasLock } from './lock';
import { isLocked, readText, settled, textOf } from './lockedText';
import { editedAt } from './noteFields';
import { allNotes, updateNote } from './notes';
import { sync, withBase } from './sync';

const NOTHING = { title: '', content: '' };
// (Other people's typing in a live session changes the text without moving the note's time.)
const same = (a, b) => ['updated_at', 'title', 'content', 'encrypted'].every((k) => a[k] === b[k]);

// work(note) gives the fields to store, or null to leave the note alone. Resolves to the note as it is then.
async function rework(id, work) {
  for (;;) {
    const n = await getNote(id);
    const fields = n && (await work(n));
    if (!fields) return n;
    const now = await updateNote(id, (s) => (same(s, n) ? fields : null));
    if (now) return now;
  }
}

/** Encrypts a note; more: other fields to change with it. */
export const lockNote = (id, more) =>
  rework(id, async (n) => (n.encrypted ? null : { ...NOTHING, locked: true, encrypted: await encryptNote(textOf(n)), ...more }));

/** Stores a note's text readable again. Rejects when it can't be opened. */
export const unlockNote = (id) =>
  rework(id, async (n) => {
    if (!isLocked(n)) return null;
    const { title, content } = await readNow(n);
    return { title, content, locked: false, encrypted: null, unsent: undefined };
  });

async function readNow(n) {
  const fields = n.unsent && (await settled(n));
  const text = await readText({ ...n, ...fields });
  if (!text) throw new Error('Locked');
  return text;
}

/**
 * Brings a locked note up to date with the key that is here now: text typed before this device heard of the lock goes in,
 * and a note locked with an earlier PIN is locked with the current one (or not at all when the PIN was removed: that
 * unlocked every note this one was with). Resolves to { note, text }; rejects when it can't be opened.
 */
export async function openNote(id) {
  const note = await rework(id, async (n) => {
    if (!isLocked(n)) return null;
    if (!getDek() && (hasLock() || !n.encrypted)) throw new Error('Locked');
    if (!n.encrypted) return { ...NOTHING, encrypted: await encryptNote(textOf(n)) }; // locked before notes were encrypted
    const { title, content, old } = await decryptNote(n.encrypted);
    if (n.unsent && getDek()) return settled(n);
    if (!old) return null;
    if (getDek()) return { encrypted: await encryptNote({ title, content }), edited_at: editedAt(n) }; // nobody wrote in it
    if (hasLock()) throw new Error('Locked'); // the key went while the note was being opened
    return { title, content, locked: false, encrypted: null };
  });
  return note && { note, text: await readNow(note) };
}

/** After unlocking: everything that waited for the key. Notes that an earlier PIN's key opens go under the current one
 *  as well (without one they stay as they are, until they are opened). */
export async function openWaiting() {
  for (const n of await allNotes()) {
    if (n.permission === 'view' || !isLocked(n)) continue;
    // Locked notes that earlier versions of the app stored still have their text from before beside them.
    if (n.encrypted && !n.dirty && n.base_encrypted !== n.encrypted) await changeNote(n.id, (s) => (s?.encrypted && !s.dirty ? withBase(s) : undefined));
    if (getDek()) await openNote(n.id).catch(() => {});
  }
  sync().catch(() => {});
}
