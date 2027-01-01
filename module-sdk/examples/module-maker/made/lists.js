// Lists of things that come from two sides: what is newer, or what two devices did at the same time.
import { mergeFields } from 'notes-kit';
import { isPlain } from './blockText.js';

/** Something newer takes the place of what is there, in the same lists and things: code may hold on to one of them, and what it changes then has to count. */
export function into(old, next) {
  if (isPlain(old) && isPlain(next)) {
    for (const key of Object.keys(old)) if (!Object.hasOwn(next, key)) delete old[key];
    for (const [key, value] of Object.entries(next)) old[key] = into(old[key], value);
    return old;
  }
  if (!Array.isArray(old) || !Array.isArray(next)) return next;
  const known = new Map(old.filter((item) => isPlain(item) && item.id != null).map((item) => [item.id, item]));
  const items = next.map((item) => {
    const was = isPlain(item) && known.get(item.id);
    if (!was) return item;
    known.delete(item.id);
    return into(was, item);
  });
  old.length = 0;
  for (const item of items) old.push(item);
  return old;
}
/** A list as [key, thing] pairs. The same number twice is two things. */
function keyed(list) {
  const times = new Map();
  return list.map((item) => {
    const key = isPlain(item) && item.id != null ? `#${item.id}` : JSON.stringify(item);
    times.set(key, (times.get(key) || 0) + 1);
    return [`${times.get(key)} ${key}`, item];
  });
}
/** What both did to a list: what each added and took away, and each thing as whoever changed it left it. */
export function mergeLists(mine, theirs, before) {
  const says = (list) => JSON.stringify(list);
  if (says(mine) === says(before)) return theirs;
  if (says(theirs) === says(before) || says(mine) === says(theirs)) return mine;
  const [was, other] = [new Map(keyed(before)), new Map(keyed(theirs))];
  const result = new Map();
  for (const [key, item] of keyed(mine)) {
    if (was.has(key) && !other.has(key)) continue; // (it was taken away there)
    result.set(key, isPlain(item) && other.has(key) ? mergeFields(item, other.get(key), was.get(key)) : item);
  }
  for (const [key, item] of other) if (!result.has(key) && !was.has(key)) result.set(key, item);
  return [...result.values()];
}
