// What didn't change stays the very same object, and not only an equal one: so undo, the screens and the checks know at once what is different.

const isThing = (v) => !!v && typeof v === 'object';
/** `now`, with everything in it that says the same as in `was` taken from there. */
export function shared(now, was) {
  if (!isThing(now) || !isThing(was) || Array.isArray(now) !== Array.isArray(was)) return Object.is(now, was) ? was : now;
  const keys = Object.keys(now);
  const all = keys.map((key) => (Object.hasOwn(was, key) ? shared(now[key], was[key]) : now[key]));
  const same = keys.length === Object.keys(was).length && keys.every((key, i) => Object.hasOwn(was, key) && Object.is(all[i], was[key]));
  if (same) return was;
  return Array.isArray(now) ? all : Object.fromEntries(keys.map((key, i) => [key, all[i]]));
}
