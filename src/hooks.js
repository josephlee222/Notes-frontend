import { createContext, useCallback, useContext, useEffect, useState, useSyncExternalStore } from 'react';
import { listNotes, listNow, listTemplates, listTrash } from './notes';
import { onNotesChanged, subscribeSync } from './sync';
import { listTransition } from './motion';

const sig = (list) => (list || []).map((n) => `${n.id}:${n.pinned ? 1 : 0}${n.reminder_at || ''}`).join(',');
const LOAD = { notes: listNotes, trash: listTrash, templates: listTemplates };

/**
 * Lets a page that is kept alive but hidden (the notes list behind a note, see App's ListLayer) stop
 * redrawing for every change: the value is a flag (pausedFlag) whose `current` is true while hidden.
 * The page reads the latest notes when it renders again on showing.
 */
export const NotesPausedContext = createContext(null);

/** A flag for NotesPausedContext: `current`, set(value) and subscribe(listener). */
export function pausedFlag(initial) {
  const listeners = new Set();
  const flag = {
    current: initial,
    set: (v) => {
      if (v === flag.current) return;
      flag.current = v;
      listeners.forEach((l) => l());
    },
    subscribe: (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
  };
  return flag;
}

const noSubscribe = () => () => {};
/**
 * True while the page this is in is kept alive but hidden. For the few parts that must react, such as
 * the + button, which is portalled out of the hidden page; only the caller re-renders.
 */
export function usePaused() {
  const flag = useContext(NotesPausedContext);
  return useSyncExternalStore(flag?.subscribe ?? noSubscribe, () => !!flag?.current);
}

/**
 * The notes on this device (or the trash, or the templates), kept up to date. The list is read from
 * the device's in-memory copy while rendering (listNow), so a page that mounts again, or the notes
 * list shown again after being kept hidden behind a note (see App's ListLayer), has the latest notes
 * in its first frame: the card a closing note shrinks into already shows the edit, and nothing
 * flashes while loading. null until the device's notes have been read once.
 * animate: notes added, removed or reordered by a change move to their places (listTransition).
 */
export function useNotes({ trash = false, templates = false, animate = false } = {}) {
  const kind = trash ? 'trash' : templates ? 'templates' : 'notes';
  const paused = useContext(NotesPausedContext);
  const subscribe = useCallback(
    (notify) => {
      let alive = true;
      let last = sig(listNow(kind));
      const changed = () =>
        LOAD[kind]().then((n) => {
          if (!alive || paused?.current) return;
          const s = sig(n);
          // Animate only when notes were added, removed or reordered.
          if (animate && last !== sig(undefined) && s !== last) listTransition(notify);
          else notify();
          last = s;
        });
      if (listNow(kind) === undefined) changed(); // the device's notes aren't in memory yet: read them
      const off = onNotesChanged(changed);
      return () => {
        alive = false;
        off();
      };
    },
    [kind, animate, paused],
  );
  return useSyncExternalStore(subscribe, () => listNow(kind) ?? null);
}

export function useSyncState() {
  const [s, setS] = useState({ status: 'idle' });
  useEffect(() => subscribeSync(setS), []);
  return s;
}

/** True while the server can't be reached, or only answers with errors, though the device is online. */
export function useUnreachable() {
  const [bad, setBad] = useState(false);
  // (A sync that is still trying doesn't change it.)
  useEffect(() => subscribeSync((s) => s.status !== 'syncing' && setBad(s.status === 'unreachable' || s.status === 'error')), []);
  return bad;
}

export function useOnline() {
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);
  return online;
}
