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

function write(key, { title, content }, seen) {
  try {
    localStorage.setItem(key, JSON.stringify({ user: currentAccount(), title, content, seen }));
  } catch {
    /* no room: the editor says so when storing the note fails as well */
  }
}
/** Keeps text for the note; seen is the text it was made from, as far as this device had stored it. */
export const writeDraft = (id, text, seen) => write(keyOf(id), text, seen);

// What is being typed in a block that a module draws (a card for a board, say) is in the module's own field, and gets to
// the note's text when it is done. While the page is out of sight, those words have a draft of their own: the page may not
// come back (closed, reloaded, ended by the phone). If it does, they are still in their field, so only an app that starts
// takes this draft. One that runs already (`started`) leaves it to the other page.
const TYPING = '.typing';
let started = false;
const typing = new Set();
/** fn() gives { language, was, code } of a block: its text, and that text with what is being typed in it now. Or null. */
export function onTyping(fn) {
  typing.add(fn);
  return () => typing.delete(fn);
}
/** The page goes out of sight, with this text in the note. (A block in a list isn't found: its lines are indented.) */
export function draftTyping(id, text) {
  const content = [...typing].map((fn) => fn()).reduce(withBlock, text.content);
  if (content !== text.content) write(keyOf(id) + TYPING, { ...text, content }, text);
}
/** The text with that of a block in it. Its fence gets longer when a line of the code would close it. */
function withBlock(content, block) {
  if (!block) return content;
  const { language, was, code } = block;
  const own = `${language}\n${was && `${was}\n`}`;
  for (let at = content.indexOf(own); at >= 0; at = content.indexOf(own, at + 1)) {
    const before = content.slice(0, at);
    // (An empty block may have an empty line.)
    const after = content.slice(at + own.length).replace(was ? '' : /^\n/, '');
    const mark = /(`{3,}|~{3,}) *$/.exec(before)?.[1];
    if (!mark || !after.startsWith(mark)) continue;
    let fence = mark;
    while (new RegExp(`^\\s*${fence}+\\s*$`, 'm').test(code)) fence += mark[0];
    const start = before.lastIndexOf(mark);
    return `${before.slice(0, start)}${fence}${before.slice(start + mark.length)}${language}\n${code}\n${fence}${after.slice(mark.length)}`;
  }
  return content;
}
/** It is back, or the note was left: what was typed there is in its text by then. */
export const dropTyping = (id) => localStorage.removeItem(keyOf(id) + TYPING);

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
  const drafts = isLocked(n) ? [] : draftsOf(n.id).filter((d) => d.draft && !(started && d.key.endsWith(TYPING)));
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
  started = true;
}
