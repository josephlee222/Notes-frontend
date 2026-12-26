// One colour per person, the same one the server gives them for live editing (keep in sync with
// COLORS in the backend's app/live.py). All dark enough for white letters (at least 4.5:1).
export const PERSON_COLORS = ['#c62828', '#1565c0', '#2e7d32', '#6a1b9a', '#00695c', '#bf360c', '#283593', '#827717', '#ad1457', '#5d4037'];
export const colorFor = (userId) => PERSON_COLORS[((Number(userId) || 0) * 7) % PERSON_COLORS.length];

/** The letter on a person's avatar. (Spreading keeps rare characters, two code units each, whole.) */
export const initial = (name) => [...(name || '?')][0].toUpperCase();

// Two letters, so "admin" and "Alice" don't both show as "A": first letters of the first two words,
// or the first two letters of a single name. Katakana names are split at ・, and spreading keeps rare
// characters (two code units each) whole.
export function initials(name) {
  const words = String(name || '?').trim().split(/[\s._・-]+/).filter(Boolean).map((w) => [...w]);
  if (words.length >= 2) return (words[0][0] + words[1][0]).toUpperCase();
  const [first, second = ''] = words[0] || ['?'];
  return first.toUpperCase() + second.toLowerCase();
}

// Each person gets their own avatar colour, picked from their id so it's the same everywhere.
const PEOPLE = {
  light: [['#d7e3ff', '#0b3d91'], ['#ffdad6', '#8c1d18'], ['#c4eed0', '#0f5223'], ['#f3daff', '#5b1a7a'], ['#ffdcc2', '#7a3a00'], ['#cdeeed', '#0b4f4c']],
  dark: [['#2d4a7a', '#d7e3ff'], ['#6e2a24', '#ffdad6'], ['#24543a', '#c4eed0'], ['#55306a', '#f3daff'], ['#6b3f1d', '#ffdcc2'], ['#1f5150', '#cdeeed']],
};

export function personColor(key, mode) {
  const s = String(key ?? '');
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  const [bg, fg] = PEOPLE[mode === 'dark' ? 'dark' : 'light'][h % 6];
  return { bgcolor: bg, color: fg };
}
