import { useEffect, useState } from 'react';
import { listNotes, listTemplates, listTrash } from './notes';
import { onNotesChanged, subscribeSync } from './sync';
import { listTransition } from './motion';

const sig = (list) => (list || []).map((n) => `${n.id}:${n.pinned ? 1 : 0}`).join(',');

export function useNotes({ trash = false, templates = false, animate = false } = {}) {
  const [notes, setNotes] = useState(null);
  useEffect(() => {
    let alive = true;
    let last = null;
    let first = true;
    const load = () =>
      (trash ? listTrash() : templates ? listTemplates() : listNotes()).then((n) => {
        if (!alive) return;
        const s = sig(n);
        // Animate only when notes were added, removed or reordered.
        if (animate && !first && s !== last) listTransition(() => setNotes(n));
        else setNotes(n);
        last = s;
        first = false;
      });
    load();
    const off = onNotesChanged(load);
    return () => {
      alive = false;
      off();
    };
  }, [trash, templates, animate]);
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
