import { useEffect, useState } from 'react';
import { listNotes, listTemplates, listTrash } from './notes';
import { onNotesChanged, subscribeSync } from './sync';
import { listTransition } from './motion';
import { onSignOut, sessionEpoch } from './session';

const sig = (list) => (list || []).map((n) => `${n.id}:${n.pinned ? 1 : 0}`).join(',');

// The last list read from the device, per kind, so a page that mounts again (coming back from a
// note) shows its notes on its first render. That keeps the card a closing note shrinks back into
// on screen, and avoids a loading flash. Refreshed by every load; dropped on sign-out.
const cache = new Map();
onSignOut('notes-cache', () => cache.clear());

export function useNotes({ trash = false, templates = false, animate = false } = {}) {
  const kind = trash ? 'trash' : templates ? 'templates' : 'notes';
  const [notes, setNotes] = useState(() => cache.get(kind) ?? null);
  useEffect(() => {
    let alive = true;
    let last = cache.has(kind) ? sig(cache.get(kind)) : null;
    let first = !cache.has(kind);
    const load = () => {
      const epoch = sessionEpoch();
      return (trash ? listTrash() : templates ? listTemplates() : listNotes()).then((n) => {
        if (epoch === sessionEpoch()) cache.set(kind, n);
        if (!alive) return;
        const s = sig(n);
        // Animate only when notes were added, removed or reordered.
        if (animate && !first && s !== last) listTransition(() => setNotes(n));
        else setNotes(n);
        last = s;
        first = false;
      });
    };
    load();
    const off = onNotesChanged(load);
    return () => {
      alive = false;
      off();
    };
  }, [kind, trash, templates, animate]);
  return notes;
}

export function useSyncState() {
  const [s, setS] = useState({ status: 'idle' });
  useEffect(() => subscribeSync(setS), []);
  return s;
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
