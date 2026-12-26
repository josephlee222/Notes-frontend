// Text that was typed but isn't stored yet: the moment between a key press and the editor storing it.
//
// Every open editor registers how it stores its text (onSaveNow), so whatever is about to end the page can have it
// stored first. A page that is closed or put away may not get to finish that: for this case the editor also puts
// the text in localStorage, which is done on the spot, and it is brought back when the app next starts
// (restoreDrafts). Not for locked notes: their text is never stored unencrypted.
import { getNote } from './db';
import { mergeNote } from './merge';
import { updateNote } from './notes';
import { currentAccount, DRAFT_PREFIX } from './session';
import { keepCopy } from './sync';

const savers = new Set();
/** fn() stores what is typed now, and may be called when there is nothing to store. */
export function onSaveNow(fn) {
  savers.add(fn);
  return () => savers.delete(fn);
}
export const saveNow = () => Promise.all([...savers].map((fn) => fn().catch(() => {})));

/** Keeps text for the note; seen is the text it was made from, as far as this device had stored it. */
export function writeDraft(id, { title, content }, seen) {
  try {
    localStorage.setItem(DRAFT_PREFIX + id, JSON.stringify({ user: currentAccount(), title, content, seen }));
  } catch {
    /* no room: the editor says so when storing the note fails as well */
  }
}
export const dropDraft = (id) => localStorage.removeItem(DRAFT_PREFIX + id);

/** Puts the drafts of this account into their notes. A note that changed since keeps both changes. */
export async function restoreDrafts() {
  for (const key of Object.keys(localStorage).filter((k) => k.startsWith(DRAFT_PREFIX))) {
    const id = key.slice(DRAFT_PREFIX.length);
    let draft = null;
    try {
      draft = JSON.parse(localStorage.getItem(key));
    } catch {
      /* cut off half-way */
    }
    const note = await getNote(id);
    const mine = draft?.seen && String(draft.user) === String(currentAccount()); // else of someone here before
    if (mine && (!note || note.permission === 'view')) {
      if (draft.title || draft.content) await keepCopy({ id }, draft);
    } else if (mine && !note.locked) {
      await updateNote(id, (n) => {
        const text = mergeNote(draft.seen, { title: n.title || '', content: n.content || '' }, draft);
        return text.title === n.title && text.content === n.content ? null : text;
      });
    }
    dropDraft(id);
  }
}
