import { useEffect, useState } from 'react';

const DEFAULTS = { mdStyling: true, tickedToBottom: true, editor: 'rich', shrinkPhotos: true };
const listeners = new Set();

export function getPref(key) {
  const v = localStorage.getItem(`notes.pref.${key}`);
  if (v == null) return DEFAULTS[key];
  try {
    return JSON.parse(v);
  } catch {
    return DEFAULTS[key];
  }
}

export function setPref(key, value) {
  localStorage.setItem(`notes.pref.${key}`, JSON.stringify(value));
  listeners.forEach((l) => l());
}

export function usePref(key) {
  const [v, setV] = useState(() => getPref(key));
  useEffect(() => {
    const l = () => setV(getPref(key));
    listeners.add(l);
    return () => listeners.delete(l);
  }, [key]);
  return [v, (nv) => setPref(key, nv)];
}
