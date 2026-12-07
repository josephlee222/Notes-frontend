import { useEffect, useState } from 'react';
import { listNotes, listTrash } from './notes';
import { onNotesChanged, subscribeSync } from './sync';

export function useNotes({ trash = false } = {}) {
  const [notes, setNotes] = useState(null);
  useEffect(() => {
    let alive = true;
    const load = () => (trash ? listTrash() : listNotes()).then((n) => alive && setNotes(n));
    load();
    const off = onNotesChanged(load);
    return () => {
      alive = false;
      off();
    };
  }, [trash]);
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
