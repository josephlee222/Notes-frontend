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
/** What both did to a list: what each added and took away, each thing as whoever changed it left it, and the order of whoever moved some of them (of both: mine). */
export function mergeLists(mine, theirs, before) {
  const says = (list) => JSON.stringify(list);
  if (says(mine) === says(before)) return theirs;
  if (says(theirs) === says(before) || says(mine) === says(theirs)) return mine;
  const [was, own, other] = [before, mine, theirs].map((list) => new Map(keyed(list)));
  const inBoth = (one, two) => says([...one.keys()].filter((key) => two.has(key)));
  const wasMoved = (side) => inBoth(side, was) !== inBoth(was, side);
  const [first, second] = wasMoved(other) && !wasMoved(own) ? [other, own] : [own, other];
  const stays = (key) => !was.has(key) || (own.has(key) && other.has(key));
  const order = [...first.keys()].filter(stays);
  // (What is new on the other side goes behind what it stands behind there. What was put at the end stays at the end.)
  const there = [...second.keys()].filter(stays);
  const end = there.findLastIndex((key) => first.has(key));
  there.forEach((key, i) => first.has(key) || order.splice(i > end ? order.length : order.indexOf(there[i - 1]) + 1, 0, key));
  return order.map((key) => {
    const [a, b] = [own.get(key), other.get(key)];
    return isPlain(a) && isPlain(b) ? mergeFields(a, b, was.get(key)) : own.has(key) ? a : b;
  });
}
