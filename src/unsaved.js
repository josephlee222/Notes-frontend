// Text that was typed but isn't stored yet: the moment between a key press and the editor storing it.
//
// Every open editor registers how it stores its text (onSaveNow), so whatever is about to end the page can have it
// stored first. A page that is closed or put away may not get to finish that: for this case the editor also puts
// the text in localStorage, which is done on the spot, and it is brought back when the app next starts
// (restoreDrafts) or the note is opened again (withDraft). Not for locked notes: their text is never stored unencrypted.
import { getNote } from './db';
import { isLocked, keepUnsent, textOf } from './lockedText';
import { mergeNote, sameText } from './merge';
import { updateNote, writable } from './notes';
import { currentAccount, DRAFT_PREFIX } from './session';
import { keepCopy } from './sync';

const savers = new Set();
/** fn() stores what is typed now, and may be called when there is nothing to store. */
export function onSaveNow(fn) {
  savers.add(fn);
  return () => savers.delete(fn);
}
export const saveNow = () => Promise.all([...savers].map((fn) => fn().catch(() => {})));

// A draft belongs to the page that wrote it: the same note can be open in two tabs.
const PAGE = Math.random().toString(36).slice(2);
const keyOf = (id) => `${DRAFT_PREFIX}${id}.${PAGE}`;
const allKeys = (prefix = '') => Object.keys(localStorage).filter((k) => k.startsWith(DRAFT_PREFIX + prefix));

/** Keeps text for the note; seen is the text it was made from, as far as this device had stored it. */
export function writeDraft(id, { title, content }, seen) {
  try {
    localStorage.setItem(keyOf(id), JSON.stringify({ user: currentAccount(), title, content, seen }));
  } catch {
    /* no room: the editor says so when storing the note fails as well */
  }
}

// The note's drafts as { key, raw, draft }; draft is null when it was cut off half-way or is of someone here before.
function draftsOf(id) {
  return allKeys(`${id}.`).map((key) => {
    const raw = localStorage.getItem(key);
    try {
      const draft = JSON.parse(raw);
      return { key, raw, draft: draft?.seen && String(draft.user) === String(currentAccount()) ? draft : null };
    } catch {
      return { key, raw, draft: null };
    }
  });
}
// (Unless that page has written it again since.)
const drop = (list) => list.forEach(({ key, raw }) => localStorage.getItem(key) === raw && localStorage.removeItem(key));

/** The notes that have one. */
export const drafted = () => [...new Set(allKeys().map((k) => k.slice(DRAFT_PREFIX.length).split('.')[0]))].filter((id) => draftsOf(id).some((d) => d.draft));

const taken = new Map(); // note id -> drafts of other pages that are in this one's text
/** This page's text of the note is stored: its draft can go, with those withDraft brought into it. */
export function dropDraft(id) {
  localStorage.removeItem(keyOf(id));
  drop(taken.get(id) || []);
  taken.delete(id);
}

/** The text of the stored note n with its drafts, if there are any, brought in: what changed on both sides is kept. */
export function withDraft(n) {
  const drafts = isLocked(n) ? [] : draftsOf(n.id).filter((d) => d.draft);
  taken.set(n.id, drafts);
  return drafts.reduce((text, { draft }) => mergeNote(draft.seen, text, draft), textOf(n));
}

/** Puts the drafts of this account into their notes. A note that changed since keeps both changes. */
export async function restoreDrafts() {
  for (const id of new Set(allKeys().map((k) => k.slice(DRAFT_PREFIX.length).split('.')[0]))) {
    const drafts = draftsOf(id);
    const list = drafts.map((d) => d.draft).filter((d) => d && !sameText(d, d.seen));
    if (list.length) {
      const bring = (text) => list.reduce((all, draft) => mergeNote(draft.seen, all, draft), text);
      if (!writable(await getNote(id))) {
        const text = bring(list[0].seen);
        if (text.title || text.content) await keepCopy({ id }, text);
      } else {
        await updateNote(id, (n) => {
          // Locked elsewhere since: they wait there until it is opened.
          if (isLocked(n)) return { unsent: list.reduce((unsent, draft) => keepUnsent(unsent, draft.seen, textOf(draft)), n.unsent) };
          const text = bring(textOf(n));
          return sameText(text, textOf(n)) ? null : text;
        });
      }
    }
    drop(drafts);
  }
}
