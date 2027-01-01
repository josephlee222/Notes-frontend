// Keeps an open project as it changes: a moment after the last change, again and again while that fails, and at once when the page goes. Without React, with tests.
import { keepVersion, readProject, writeLast, writeProject } from './store.js';

const SAVE_AFTER = 1200;
const RETRY = 10_000;
const STALE = 15_000; // older than this, it is looked at again when the person comes back to the page
const TRIES = 5; // so often is it put over what other devices wrote, before it waits for a while

/**
 * Whether somebody may be about to leave with this 'blur' or 'keydown'. When all of the app is closed or loaded again, nothing that is said at the last moment gets out of a frame. Who
 * goes for the address line, for another window or for the keys that do it leaves the page a moment before.
 */
export const isLeaving = (e) => e.type === 'blur' || e.key === 'F5' || ((e.ctrlKey || e.metaKey) && /^[rwq]$/i.test(e.key));

const savers = new Map(); // key -> the one of a project that is open, or of one that still has something to save

/**
 * makeSaver({ key, editor, stamp, isKept, onState, say }) gives
 *   start()    follow the editor; gives a function that ends it, once everything is saved
 *   flush()    save now. Resolves when that is done, also when it failed (then it is tried again)
 *   isSaved()  whether what is in the editor is what is kept
 * stamp: of the one that the editor began with (readProject); isKept: false when that isn't saved yet. onState('saved' | 'saving' | 'failed').
 * say(what, error): 'failed' (once, until it works again or fails for another reason), 'other' (another device had changed it, too: that one is among the versions), 'back' (it was
 * deleted elsewhere, and is there again) or 'newer' (another device changed it, and nothing was changed here: it is in the editor now).
 */
export function makeSaver({ key, editor, stamp, isKept = true, onState = () => {}, say = () => {} }) {
  let written = isKept ? editor.project : null;
  let timer = 0;
  let busy = null;
  let failed = ''; // why, while it does
  let lookedAt = Date.now();
  let isOpen = false;
  let stop = () => {};

  const isSaved = () => editor.project === written;
  const tell = () => onState(isSaved() ? 'saved' : failed ? 'failed' : 'saving');
  const later = (ms) => {
    clearTimeout(timer);
    timer = setTimeout(flush, ms);
  };
  /** Once more, unless it is for a reason that only waiting helps with. Gives whether it was written. */
  async function write() {
    for (let tries = 0; ; tries++) {
      const mine = editor.project;
      try {
        stamp = await writeProject(key, mine, stamp);
        written = mine;
        failed = '';
        lookedAt = Date.now();
        return;
      } catch (error) {
        if (error.code !== 'conflict' || tries === TRIES) return void wrong(error);
        // Another device wrote meanwhile. What is here goes on; the other one is kept among the versions, so neither is lost.
        if (error.project) {
          try {
            await keepVersion(key, error.project, { packed: false, name: `other ${new Date().toISOString().slice(0, 16)}` });
          } catch (e) {
            return void wrong(e);
          }
        }
        stamp = error.stamp;
        say(error.project ? 'other' : 'back');
      }
    }
  }
  function wrong(error) {
    const why = error.code || 'failed';
    if (why !== failed) say('failed', error);
    failed = why;
  }
  function flush() {
    clearTimeout(timer);
    if (isSaved()) return busy || Promise.resolve();
    // (What is changed while it is on its way goes after it.)
    if (busy) return busy.then(() => (failed ? undefined : flush()));
    busy = write().finally(() => {
      busy = null;
      if (!isSaved()) later(failed ? RETRY : SAVE_AFTER);
      else if (!isOpen) end();
      tell();
    });
    return busy;
  }

  // (What is packed comes too late when the page goes: as it is, then. When something is on its way already, nobody knows yet over what this is written.)
  const lastWords = () => {
    if (isSaved()) return;
    const mine = editor.project;
    writeLast(key, mine, busy ? undefined : stamp).then((now) => ((stamp = now), (written = mine)), () => {});
  };
  /** Somebody who works on two devices wants to go on with what is there, not with what was here the last time. */
  async function look() {
    if (!isSaved() || busy || Date.now() - lookedAt < STALE) return;
    lookedAt = Date.now();
    const now = await readProject(key).catch(() => null);
    if (!now || now.stamp === stamp || !isSaved() || busy) return;
    ({ stamp, project: written } = now);
    editor.change(written);
    say('newer');
  }
  const leaves = (e) => isLeaving(e) && void flush();
  const turned = () => (document.visibilityState === 'hidden' ? void flush() : isOpen && look());
  function end() {
    stop();
    removeEventListener('pagehide', lastWords);
    for (const kind of ['blur', 'keydown']) removeEventListener(kind, leaves);
    document.removeEventListener('visibilitychange', turned);
    clearTimeout(timer);
    if (savers.get(key) === it) savers.delete(key);
    if (!isOpen) stop = editor.onChange(late);
  }
  /** "Undo" in a message that is still there after it was closed: that is kept as well, unless it was opened again. */
  function late() {
    if (isSaved() || savers.has(key)) return;
    savers.set(key, it);
    flush();
  }

  const it = {
    isSaved,
    flush,
    start() {
      isOpen = true;
      savers.set(key, it);
      stop();
      stop = editor.onChange(() => {
        if (isSaved()) clearTimeout(timer); // (by going back to it)
        else later(SAVE_AFTER);
        tell();
      });
      addEventListener('pagehide', lastWords);
      for (const kind of ['blur', 'keydown']) addEventListener(kind, leaves);
      document.addEventListener('visibilitychange', turned);
      if (!isSaved()) later(0);
      else look();
      tell();
      return () => {
        isOpen = false;
        if (isSaved() && !busy) end();
        else flush();
      };
    },
    /** Another one goes on with what this one couldn't save: that, as readProject() gives it. Nothing when it is saved, or still open. */
    give() {
      if (isOpen || isSaved()) return null;
      end();
      return { project: editor.project, stamp, isKept: false };
    },
  };
  return it;
}

/** Reads a project to open it: { project, stamp, isKept }. One that was closed a moment ago may not be saved yet, or can't be: then it goes on with that. */
export async function openProject(key) {
  const before = savers.get(key);
  await before?.flush();
  return before?.give() || readProject(key);
}
