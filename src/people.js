// One colour per person, the same one the server gives them for live editing (keep in sync with
// COLORS in the backend's app/live.py). All dark enough for white letters (at least 4.5:1).
export const PERSON_COLORS = ['#c62828', '#1565c0', '#2e7d32', '#6a1b9a', '#00695c', '#bf360c', '#283593', '#827717', '#ad1457', '#5d4037'];
export const colorFor = (userId) => PERSON_COLORS[((Number(userId) || 0) * 7) % PERSON_COLORS.length];

// Two letters, so "admin" and "Alice" don't both show as "A": first letters of the first two words,
// or the first two letters of a single name.
export function initials(name) {
  const words = String(name || '?').trim().split(/[\s._-]+/).filter(Boolean);
  if (words.length >= 2) return (words[0][0] + words[1][0]).toUpperCase();
  const w = words[0] || '?';
  return (w[0].toUpperCase() + (w[1] || '').toLowerCase()).slice(0, 2);
}
