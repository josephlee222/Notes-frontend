// A checklist as its editor works on it: the items in the order of the text, and everything that can be done to them.
// Nothing here knows about React or the page, and nothing is changed in place: each function returns a new list.
//
//   list  { items, tail }                                    tail: the line breaks after the last item
//   item  { key, before, head, text, due, indent, checked }
//     before  blank lines above it
//     head    what the line has before its words, "  - [x] " (indent and checked are read from it)
//     text    its words, as Markdown
//     due     a date at the very end of the line, as written: " 📅 2026-12-26". (Of two dates the first one counts, as on
//             the Tasks page: then both stay in the words.)
//     took    the sub-items that were ticked along with it, so that unticking it frees just those
//
// An item that wasn't touched is written back letter by letter as it was read. Ticking an item only changes its box: with
// "ticked items to the bottom" on, it moves on screen (see shown), not in the text. So unticking puts it back where it
// was, and nobody typing in the same list finds a line gone from under their caret.
import { parseDue, putDue } from '../../due';
import { pieces } from '../../merge';
import { TASK } from '../checklist';

/** Sub-items go this deep; deeper ones that a note already has are shown at this level. */
export const DEEPEST = 4;

const BOX = /\[[ xX]\]/;
const DUE = /(?:📅\s*|\bdue:\s*)\d{4}-\d{2}-\d{2}\s*$/u;

let made = 0;
const make = (head, text = '', due = '', before = '', key = `i${++made}`) => ({ key, before, head, text, due, indent: /^\s*/.exec(head)[0], checked: !head.includes('[ ]') });
const headed = (item, head) => ({ ...make(head, item.text, item.due, item.before, item.key), took: item.took });
const boxed = (item, on) => (item.checked === on ? item : headed(item, item.head.replace(BOX, on ? '[x]' : '[ ]')));
/** An empty, unticked item written the way `item` is, at `indent`. */
const fresh = (item, indent = item.indent) => make(indent + item.head.slice(item.indent.length).replace(/\[[ xX]\]\s?$/, '[ ] '));
/** Nothing in it yet. */
export const blank = (item) => !item.text && !item.due;
const lineOf = (item) => item.head + item.text + item.due;
const wordsOf = (item) => item.text + item.due;
// A date stands apart from the words before it.
const apart = (text, due) => (text && /^\S/.test(due) ? ` ${due}` : due);

function split(words) {
  const m = DUE.exec(words);
  const text = m && !parseDue(words.slice(0, m.index)).due ? words.slice(0, m.index).trimEnd() : words;
  return [text, words.slice(text.length)];
}

/** The date of an item (2026-12-26), at its end or in its words, or null. */
export const dateOf = (item) => parseDue(wordsOf(item)).due;
/** The one that stands beside its words. */
export const dateBeside = (item) => parseDue(item.due).due;

/** Reads a checklist. was: the items there were until now; the ones that are still there keep their keys (and with them
 *  their row on screen, the caret in it, and how they slide). typing: the key of the item the caret is in. */
export function read(md, was = [], typing) {
  const items = [];
  let rest = [];
  for (const line of md.split('\n')) {
    const m = TASK.exec(line);
    if (!m) {
      rest.push(line);
      continue;
    }
    items.push(make(m[1], ...split(m[4]), rest.map((l) => `${l}\n`).join('')));
    rest = [];
  }
  return { items: keep(was, items, typing), tail: items.length ? rest.map((l) => `\n${l}`).join('') : '' };
}

export const write = ({ items, tail }) => items.map((i) => i.before + lineOf(i)).join('\n') + tail;

/** Where the words of each item start in the text, for carets. (A date at the end comes after them.) */
export function starts({ items }) {
  let at = 0;
  return items.map((i) => {
    const start = at + i.before.length + i.head.length;
    at = start + i.text.length + i.due.length + 1;
    return start;
  });
}

// Which old item each new one is: the same words first, in order (so of two equal items each stays itself), then the
// same words somewhere else (it was moved), then the place (it was edited).
function keep(was, now, typing) {
  if (!was.length) return now;
  const old = new Array(now.length);
  const free = new Set(was.keys());
  const pair = (i, j) => {
    old[j] = was[i];
    free.delete(i);
  };
  const changed = pieces(was.map(wordsOf), now.map(wordsOf));
  const left = []; // [old places, new places] of each stretch that changed
  let i = 0;
  let j = 0;
  for (const [start, end, { length }] of [...changed, [was.length, was.length, []]]) {
    while (i < start) pair(i++, j++);
    left.push([Array.from({ length: end - start }, (_, n) => start + n), Array.from({ length }, (_, n) => j + n)]);
    i = end;
    j += length;
  }
  const moved = new Map();
  for (const k of free) moved.set(wordsOf(was[k]), [...(moved.get(wordsOf(was[k])) || []), k]);
  for (const [, news] of left)
    for (const n of news) {
      const k = wordsOf(now[n]) && moved.get(wordsOf(now[n]))?.shift();
      if (k >= 0) pair(k, n);
    }
  for (const [olds, news] of left) {
    const open = news.filter((n) => !old[n]);
    olds.filter((k) => free.has(k)).forEach((k, n) => n < open.length && pair(k, open[n]));
  }
  return now.map((item, n) => {
    const o = old[n];
    if (!o) return item;
    // Where someone types, a date starts where it did: one being typed stays in the text until the caret leaves (see
    // settle), and a space typed before one stays with the words.
    const words = wordsOf(item);
    const same = o.key === typing && words.endsWith(o.due) ? { ...item, text: words.slice(0, words.length - o.due.length), due: o.due } : item;
    return same.before === o.before && same.head === o.head && same.text === o.text && same.due === o.due ? o : { ...same, key: o.key, took: o.took };
  });
}

// ---- Levels, and the order on screen ----

const width = (indent) => [...indent].reduce((w, c) => w + (c === '\t' ? 4 - (w % 4) : 1), 0);

/** levels: how deep each item is; ends: where its sub-items end (the place after the last one). An item belongs to the
 *  one above it that it is indented under by two spaces or more, as in Markdown. */
export function outline(items) {
  const levels = [];
  const ends = [];
  const over = []; // the items the next one could belong to
  items.forEach((item, i) => {
    const w = width(item.indent);
    while (over.length && w < over[over.length - 1].w + 2) ends[over.pop().i] = i;
    levels.push(over.length);
    over.push({ i, w });
  });
  for (const { i } of over) ends[i] = items.length;
  return { levels, ends };
}

/**
 * The places of the items in the order they are shown: { open, ticked }. With toBottom an item that is done, with all
 * its sub-items, goes below the others it stands next to; whole ones like that make up `ticked`. An item with something
 * left to do under it stays where it is, so that nothing open ends up in the folded part.
 */
export function shown(items, { ends }, toBottom) {
  const done = [];
  for (let i = items.length - 1; i >= 0; i--) {
    done[i] = items[i].checked;
    for (let k = i + 1; done[i] && k < ends[i]; k = ends[k]) done[i] = done[k];
  }
  const place = (from, to, out, late) => {
    const last = [];
    for (let i = from; i < to; i = ends[i]) {
      if (toBottom && done[i]) last.push(i);
      else put(i, out);
    }
    for (const i of last) put(i, late || out);
  };
  const put = (i, out) => {
    out.push(i);
    place(i + 1, ends[i], out);
  };
  const open = [];
  const ticked = [];
  place(0, items.length, open, ticked);
  return { open, ticked };
}

// ---- Changes to one item ----

const at = (items, key) => items.findIndex((i) => i.key === key);
const swap = (list, i, item) => ({ ...list, items: list.items.map((x, k) => (k === i ? item : x)) });
const splice = (list, ...args) => {
  const items = [...list.items];
  items.splice(...args);
  return { ...list, items };
};

export function setText(list, key, text) {
  const i = at(list.items, key);
  const item = list.items[i];
  if (!item || item.text === text) return list;
  // "- [ ]" without the space after it would not be an item with words behind it.
  const head = text && item.head.endsWith(']') ? `${item.head} ` : item.head;
  return swap(list, i, { ...item, head, text, due: apart(text, item.due) });
}

/** date: 2026-12-26, or null for none. */
export function setDate(list, key, date) {
  const i = at(list.items, key);
  const item = list.items[i];
  if (!item || dateOf(item) === date) return list;
  if (parseDue(item.text).due) return swap(list, i, { ...item, text: putDue(item.text, date) });
  const head = date && item.head.endsWith(']') ? `${item.head} ` : item.head;
  return swap(list, i, { ...item, head, due: date ? apart(item.text, `📅 ${date}`) : '' });
}

/** The caret has left the item: a date typed at its end is one from now on. The text stays the same. */
export function settle(list, key) {
  const i = at(list.items, key);
  const item = list.items[i];
  if (!item) return list;
  const [text, due] = split(wordsOf(item));
  return text === item.text ? list : swap(list, i, { ...item, text, due });
}

/**
 * Ticking an item ticks what is under it as well: done is done, and its sub-items would otherwise still be waiting on the
 * Tasks page, out of sight here. Unticking frees the ones that were ticked along with it, and the items it is under: those
 * have something left to do again.
 */
export function tick(list, key, on) {
  const { items } = list;
  const { ends } = outline(items);
  const i = at(items, key);
  if (i < 0) return list;
  const change = new Set();
  if (on) {
    for (let k = i; k < ends[i]; k++) if (!items[k].checked) change.add(k);
  } else {
    items.forEach((item, k) => {
      const above = k <= i && i < ends[k];
      const along = k > i && k < ends[i] && items[i].took?.includes(item.key);
      if (item.checked && (above || along)) change.add(k);
    });
  }
  const took = on ? [...change].filter((k) => k !== i).map((k) => items[k].key) : undefined;
  return { ...list, items: items.map((item, k) => (change.has(k) ? { ...boxed(item, on), took: k === i ? took : item.took } : item)) };
}

// ---- Adding, joining, removing. Where the caret goes comes with the new list: { list, key, at } ----

/**
 * Enter at start..end in an item. The item stays the one it was, with its date and its sub-items, as long as some of its
 * words stay in it; the rest goes in a new one below. Below an item with sub-items that is the first of them, so they
 * keep the item they belong to. On an empty item Enter moves it out a level, and does nothing at the top: a row of empty
 * items is no use. null: nothing to do.
 */
export function enter(list, key, start, end) {
  const { items } = list;
  const i = at(items, key);
  const item = items[i];
  const { levels, ends } = outline(items);
  if (blank(item)) return levels[i] ? { list: moveOut(list, key), key, at: 0 } : null;
  const first = item.text.slice(0, start);
  const rest = item.text.slice(end);
  if (!first && rest) return { list: splice(setText(list, key, rest), i, 0, fresh(item)), key, at: 0 };
  const below = { ...boxed(fresh(item, ends[i] > i + 1 ? items[i + 1].indent : item.indent), !!rest && item.checked), text: rest };
  return { list: splice(setText(list, key, first), i + 1, 0, below), key: below.key, at: 0 };
}

/** Joins an item to the one shown above it (Backspace at its start). The upper one keeps its date, if it has one. */
export function join(list, key, above) {
  const { items } = list;
  const i = at(items, key);
  const p = at(items, above);
  const [low, up] = [items[i], items[p]];
  const both = blank(up) ? { ...boxed(up, low.checked), text: low.text, due: low.due } : { ...up, text: up.text + low.text, due: up.due || apart(up.text + low.text, low.due) };
  const { levels, ends } = outline(items);
  // Its sub-items stay as deep as they are, or go one level up when that leaves them under nothing.
  const under = items.slice(i + 1, ends[i]);
  const moved = levels[i] > levels[p] ? indented(under, low.indent) : under;
  const next = splice(list, i, ends[i] - i, ...moved);
  return { list: swap(next, at(next.items, above), both), key: above, at: up.text.length };
}

/** Takes an item out, with its sub-items. gone puts them back (see putBack). The last item leaves an empty one. */
export function remove(list, key) {
  const { items } = list;
  const i = at(items, key);
  const group = items.slice(i, outline(items).ends[i]);
  const gone = { items: group, after: items[i - 1]?.key, place: i };
  if (group.length === items.length) return { list: { ...list, items: [fresh(items[0], '')] }, gone };
  return { list: splice(list, i, group.length), gone };
}

export function putBack(list, { items: group, after, place }) {
  const { items } = list;
  if (group.some((item) => at(items, item.key) >= 0)) return list; // they are back already
  if (items.length === 1 && blank(items[0])) return { ...list, items: group };
  const p = at(items, after);
  return splice(list, p < 0 ? Math.min(after ? place : 0, items.length) : p + 1, 0, ...group);
}

/** A new item at the end, or the empty one that is there already. */
export function add(list) {
  const { items } = list;
  const last = items[items.length - 1];
  if (last && blank(last) && !last.checked && !outline(items).levels[items.length - 1]) return { list, key: last.key, at: 0 };
  const item = last ? fresh(last, items[0].indent) : make('- [ ] ');
  return { list: splice(list, items.length, 0, item), key: item.key, at: 0 };
}

// ---- Moving ----

// What one level in is written with: as the list does it, or two spaces.
function step(items) {
  const { ends } = outline(items);
  const i = items.findIndex((_, k) => ends[k] > k + 1);
  return i >= 0 && items[i + 1].indent.startsWith(items[i].indent) ? items[i + 1].indent.slice(items[i].indent.length) : '  ';
}
const under = (items, p) => (outline(items).ends[p] > p + 1 ? items[p + 1].indent : items[p].indent + step(items));

// An item and its sub-items (or only sub-items), with the first one at `indent` and the others as deep under it as before.
function indented(group, indent) {
  const was = group[0]?.indent;
  if (was === undefined || was === indent) return group;
  const { levels } = outline(group);
  const one = step(group);
  return group.map((item, i) => headed(item, indent + (item.indent.startsWith(was) ? item.indent.slice(was.length) : one.repeat(levels[i])) + item.head.slice(item.indent.length)));
}

const parent = (levels, i) => {
  let p = i - 1;
  while (levels[p] >= levels[i]) p--;
  return p;
};

/** Puts an item, with its sub-items, below the row `after` (null: at the top) as an item of that level. */
export function place(list, key, after, level) {
  const { items } = list;
  const i = at(items, key);
  if (i < 0) return list;
  const end = outline(items).ends[i];
  const group = items.slice(i, end);
  const rest = [...items.slice(0, i), ...items.slice(end)];
  let to = 0;
  let indent = rest[0]?.indent ?? '';
  let p = at(rest, after);
  if (p >= 0) {
    const { levels, ends } = outline(rest);
    if (level > levels[p]) {
      to = p + 1;
      indent = under(rest, p);
    } else {
      while (levels[p] > level) p = parent(levels, p);
      to = ends[p];
      indent = rest[p].indent;
    }
  }
  rest.splice(to, 0, ...indented(group, indent));
  return { ...list, items: rest };
}

/** order: the places of the items in the part of the list the item is shown in (see shown). */
export function moveIn(list, key, order) {
  const { items } = list;
  const { levels } = outline(items);
  const n = order.findIndex((k) => items[k].key === key);
  const above = order[n - 1];
  const level = levels[order[n]];
  return n > 0 && levels[above] >= level && level < DEEPEST ? place(list, key, items[above].key, level + 1) : list;
}

/** One level out, where it stands: the items below it that were next to it are under it then, as in other editors. */
export function moveOut(list, key) {
  const { items } = list;
  const i = at(items, key);
  const { levels, ends } = outline(items);
  if (!levels[i]) return list;
  const group = indented(items.slice(i, ends[i]), items[parent(levels, i)].indent);
  return splice(list, i, group.length, ...group);
}

/** Past the item shown above it (-1) or below it (1) that it stands next to. */
export function moveBy(list, key, by, order) {
  const { items } = list;
  const { levels, ends } = outline(items);
  const n = order.findIndex((k) => items[k].key === key);
  const i = order[n];
  let m = n + by;
  while (m >= 0 && m < order.length && levels[order[m]] > levels[i]) m += by;
  const o = order[m];
  if (o === undefined || levels[o] < levels[i]) return list;
  const group = items.slice(i, ends[i]);
  const rest = [...items.slice(0, i), ...items.slice(ends[i])];
  const k = at(rest, items[o].key);
  rest.splice(by < 0 ? k : outline(rest).ends[k], 0, ...group);
  return { ...list, items: rest };
}

// ---- Pasting ----

const SIGN = /^(?:[•◦▪‣⁃●○■□\uf0b7\uf0a7]\s*|[-*+]\s+|[o§]\t|\d{1,3}[.)]\s+)/;
const CHECK = /^(?:\[([ xX])\](?:\s+|$)|([☐☑☒])\s*)/u;

/** The items in a pasted text, or null when it is just some words for the line the caret is in. */
export function pasted(text) {
  const lines = text.split(/\r\n?|[\n\u2028\u2029]/).filter((l) => l.trim());
  if (!lines.length || (lines.length === 1 && !/[\r\n]/.test(text) && !/^\s*(?:[-*+]\s+)?\[[ xX]\]\s/.test(text))) return null;
  const items = lines.map((line) => {
    const indent = /^\s*/.exec(line)[0];
    let words = line.slice(indent.length).replace(SIGN, '');
    const box = CHECK.exec(words);
    if (box) words = words.slice(box[0].length);
    return make(`${indent}- [${box && box[1] !== ' ' && box[2] !== '☐' ? 'x' : ' '}] `, ...split(words.trim()));
  });
  const { levels } = outline(items);
  return items.map((item, i) => ({ item, level: levels[i] }));
}

/** Puts pasted items in at start..end of an item: an empty one becomes the first of them, else they go below it. */
export function paste(list, key, start, end, added) {
  const i = at(list.items, key);
  const was = list.items[i];
  const words = was.text.slice(0, start) + was.text.slice(end);
  const one = step(list.items);
  const rows = added.map(({ item, level }) => headed(item, was.indent + one.repeat(Math.min(level, DEEPEST)) + boxed(fresh(was), item.checked).head.slice(was.indent.length)));
  if (rows.length === 1 && !rows[0].checked) {
    const { text, due } = rows[0];
    const next = setText(list, key, was.text.slice(0, start) + text + was.text.slice(end));
    return { list: due && !was.due ? swap(next, i, { ...next.items[i], due }) : next, key, at: start + text.length };
  }
  const first = words.trim() || was.due ? [] : [{ ...rows.shift(), key, before: was.before }];
  const next = first.length ? swap(list, i, first[0]) : setText(list, key, words);
  const last = rows[rows.length - 1] || first[0];
  return { list: splice(next, outline(next.items).ends[i], 0, ...rows), key: last.key, at: last.text.length };
}
