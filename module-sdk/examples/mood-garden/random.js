// Chance that comes out the same every time: a day's plant looks alike on every device and every visit, because it grows
// from the day itself.

/** A number for a text. */
export function hash(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** A function that gives the next number from 0 up to 1, always the same ones for the same seed (mulberry32). */
export function random(seed) {
  let a = typeof seed === 'string' ? hash(seed) : seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Between two numbers. */
export const between = (r, from, to) => from + r() * (to - from);
/** One of a list. */
export const pick = (r, list) => list[Math.floor(r() * list.length)];
