// Three-way text merge, for changes that meet on this device: another tab, another device's text arriving while
// something typed here isn't saved yet, or an edit in a locked note (which the server can't read, so can't merge).
// The same merge as the server's (Notes-backend app/merge.py, which explains the rules); both run the cases in
// merge.cases.json: change them together.

const WORDS = /\[[ xX]\]|[\u2e80-\u{10ffff}]|(?:(?![\u2e80-\u{10ffff}])[\p{L}\p{N}\p{M}_])+|\s+|[^\p{L}\p{N}\p{M}_\s]/gu;
const BOX = /\[[ xX]\]/g;

const linesOf = (s) => s.match(/[^\n]*\n|[^\n]+/g) || [];
const wordsOf = (s) => s.match(WORDS) || [];

// How many items (or characters) a and b share at the start, and at the end after that.
function ends(a, b) {
  const n = Math.min(a.length, b.length);
  let p = 0;
  while (p < n && a[p] === b[p]) p++;
  let s = 0;
  while (s < n - p && a[a.length - 1 - s] === b[b.length - 1 - s]) s++;
  return [p, s];
}

// The items a and b have in common, in order: [[place in a, place in b]].
const CELLS = 4e6;
function common(a, b, i0 = 0, i1 = a.length, j0 = 0, j1 = b.length) {
  const n = i1 - i0;
  const m = j1 - j0;
  if (!n || !m) return [];
  if (n * m > CELLS) return byLandmarks(a, b, i0, i1, j0, j1);
  const w = m + 1;
  const len = new Uint16Array((n + 1) * w);
  for (let i = n - 1; i >= 0; i--)
    for (let j = m - 1; j >= 0; j--) len[i * w + j] = a[i0 + i] === b[j0 + j] ? len[(i + 1) * w + j + 1] + 1 : Math.max(len[(i + 1) * w + j], len[i * w + j + 1]);
  const out = [];
  for (let i = 0, j = 0; i < n && j < m; )
    if (a[i0 + i] === b[j0 + j]) out.push([i0 + i++, j0 + j++]);
    else if (len[(i + 1) * w + j] >= len[i * w + j + 1]) i++;
    else j++;
  return out;
}

// Too long to compare every line with every line: line the texts up by the lines that occur once in each.
function byLandmarks(a, b, i0, i1, j0, j1) {
  const once = (x, from, to) => {
    const at = new Map();
    for (let i = from; i < to; i++) at.set(x[i], at.has(x[i]) ? -1 : i);
    return at;
  };
  const inB = once(b, j0, j1);
  const out = [];
  let i = i0;
  let j = j0;
  const upTo = (x, y) => (x - i) * (y - j) <= CELLS && append(out, common(a, b, i, x, j, y));
  for (const [line, x] of once(a, i0, i1)) {
    const y = inB.get(line);
    if (x < i || !(y >= j)) continue;
    upTo(x, y);
    out.push([x, y]);
    i = x + 1;
    j = y + 1;
  }
  upTo(i1, j1);
  return out;
}

// (Not push(...items): browsers limit how many arguments a call takes.)
function append(out, items) {
  for (const x of items) out.push(x);
}

// What turns a into b: [start, end, new items] in a's positions, in order.
function changes(a, b) {
  const [p, s] = ends(a, b);
  const n = a.length - s;
  const m = b.length - s;
  const out = [];
  let i = p;
  let j = p;
  for (const [x, y] of [...common(a, b, p, n, p, m), [n, m]]) {
    if (x > i || y > j) out.push([i, x, b.slice(j, y)]);
    i = x + 1;
    j = y + 1;
  }
  return out;
}

// Is y the line x, edited?
function alike(x, y) {
  const [a, b] = [x, y].map((l) => l.replace(BOX, '').trim());
  if (a === b) return true;
  const [p, s] = ends(a, b);
  return 2 * (p + s) >= Math.max(a.length, b.length);
}

// Changed stretches cut into single lines where the new line is an edit of the old one.
function finer(lines, list) {
  const out = [];
  for (let [start, end, items] of list) {
    let i = 0;
    let j = items.length;
    const after = [];
    while (start < end && i < j && alike(lines[start], items[i])) out.push([start, ++start, [items[i++]]]);
    while (start < end && i < j && alike(lines[end - 1], items[j - 1])) after.push([--end, end + 1, [items[--j]]]);
    if (start < end || i < j) out.push([start, end, items.slice(i, j)]);
    append(out, after.reverse());
  }
  return out;
}

/** What turns the list a into b, item by item where a new one is an edit of the old: [[start, end, new items]] in a's places. */
export const pieces = (a, b) => finer(a, changes(a, b));

// Everything in b is also in a, in order (or was typed further there).
function holds(a, b) {
  let i = 0;
  for (const x of a) if (i < b.length && (x === b[i] || (b[i] !== '\n' && x.startsWith(b[i].replace(/\n$/, ''))))) i++;
  return i === b.length;
}

// The new lines of both sides, for one place.
function both(m, t) {
  if (holds(m, t)) return m;
  if (holds(t, m)) return t;
  let [p, s] = ends(m, t);
  // Blank lines set paragraphs apart: each side keeps its own next to what it wrote.
  while (p && !m[p - 1].trim()) p--;
  while (s && !m[m.length - s].trim()) s--;
  return [...m.slice(0, m.length - s), ...t.slice(p)];
}

// base with both lists of changes made. Where two meet (or, with touch, stand next to each other), `meet` says what
// goes there: it gets the piece of base when both changed exactly that, else null, and the new items of each side.
// null from it gives up.
function weave(base, mine, theirs, meet, touch = false) {
  const todo = [...mine.map((c) => [...c, 0]), ...theirs.map((c) => [...c, 1])].sort((x, y) => x[0] - y[0] || x[1] - y[1] || x[3] - y[3]);
  const out = [];
  let pos = 0;
  for (let i = 0; i < todo.length; ) {
    const first = i;
    let [start, end] = todo[i];
    const added = [[], []];
    const sides = new Set();
    for (; i < todo.length; i++) {
      const [s, e, items, side] = todo[i];
      // Changes meet when they share an item or the same gap between two.
      if (sides.size && !(s < end || (s === end && (touch || (s === e && s === start))))) break;
      append(added[side], items);
      sides.add(side);
      end = Math.max(end, e);
    }
    let put = added[0].length ? added[0] : added[1];
    if (sides.size === 2) {
      const same = todo.slice(first, i).every((c) => c[0] === start && c[1] === end);
      put = meet(same ? base.slice(start, end) : null, ...added);
      if (!put) return null;
    }
    append(out, base.slice(pos, start));
    append(out, put);
    pos = end;
  }
  append(out, base.slice(pos));
  return out;
}

const wordsMeet = (old, m, t) => (!old ? null : holds(m, t) ? m : holds(t, m) ? t : null);

function linesMeet(old, m, t) {
  if (old?.length === 1 && m.length === 1 && t.length === 1 && !holds(m, t) && !holds(t, m)) {
    const line = mergeLine(old[0], m[0], t[0]) ?? typedOn(old[0], m[0], t[0]);
    if (line !== null) return [line];
  }
  return both(m, t);
}

// The line of the side that is further, when both put something in at the same place and one of the two is how the other
// begins: the same typing, seen earlier and later. (Right before a word it is one word with that, which mergeLine can't
// tell apart: "very ni" and "very" in front of "cold" make "very nicold" and "verycold".)
function typedOn(base, m, t) {
  const [p, s] = ends(base, m);
  const [q, r] = ends(base, t);
  if (p !== q || s !== r || p + s < base.length) return null;
  const [a, b] = [m, t].map((x) => x.slice(p, x.length - s));
  return a.startsWith(b) ? m : b.startsWith(a) ? t : null;
}

// One line both sides changed: their changes together, or null when they touch.
function mergeLine(base, m, t) {
  const b = wordsOf(base);
  const cm = changes(b, wordsOf(m));
  const ct = changes(b, wordsOf(t));
  // Too little left of the line on either side: the mix would read as neither.
  const count = (items) => items.filter((x) => x.trim()).length;
  const most = (c) => 2 * c.reduce((n, [s, e]) => n + count(b.slice(s, e)), 0) > count(b);
  if (most(cm) || most(ct)) return null;
  return weave(b, cm, ct, wordsMeet, true)?.join('') ?? null;
}

// Each side changed one stretch of text and they don't touch: both exactly as typed.
function onePlace(base, mine, theirs) {
  const [mp, ms] = ends(base, mine);
  const [tp, ts] = ends(base, theirs);
  const m1 = base.length - ms;
  const t1 = base.length - ts;
  const put = theirs.slice(tp, theirs.length - ts);
  const delta = mine.length - base.length;
  if (t1 >= mp && tp <= m1) return null;
  const from = Math.min(m1, t1);
  const gap = (from ? base[from - 1] : '\n') + base.slice(from, Math.max(mp, tp));
  if ([base.slice(mp, m1), mine.slice(mp, mine.length - ms), base.slice(tp, t1), put].some((x) => x.includes('\n')) && gap.split('\n').length < 3) return null;
  if (t1 < mp) return mine.slice(0, tp) + put + mine.slice(t1);
  return mine.slice(0, tp + delta) + put + mine.slice(t1 + delta);
}

// The editor used to write some characters as codes, **Agenda:&#x20;**&#x62;udget for **Agenda:** budget, and takes them
// out when it writes a paragraph again; so does the server's clean-up of stored notes.
const CODE = /&#x([\dA-F]{1,5}|10[\dA-F]{4});/g;
const codesIn = (text) => text.match(CODE)?.length || 0;

// The same for a line with codes and without them: the characters themselves (but a line break), spaces after the marks they
// stand at, _ as *, and no marks around nothing. All else counts: 2 * 3 isn't 23, and making a word bold is an edit.
const bare = (line) =>
  line
    .replace(CODE, (code, hex) => (hex === 'A' ? code : String.fromCodePoint(parseInt(hex, 16))))
    .replace(/_/g, '*')
    .replace(/[\s*~]+/g, (gap) => {
      const parts = gap.trim().split(/\s+/);
      if (parts.length === 2 && parts[0] === [...parts[1]].reverse().join('')) return ' ';
      return parts.join('') + (/\s/.test(gap) ? ' ' : '');
    })
    .trim();

// The texts to merge (what they started from first), with the lines whose codes are gone in one of them written like that
// in all: nobody edited those, and they must not clash with a line someone did edit.
function withoutCodes(base, ...texts) {
  const known = new Set(base.split('\n'));
  const written = texts.flatMap((text) => text.split('\n')).filter((line) => line && !(known.has(line) && codesIn(line)));
  const clean = new Map(written.sort((a, b) => codesIn(b) - codesIn(a)).map((line) => [bare(line), line])); // (the one with the fewest codes)
  const now = new Map();
  for (const line of known) {
    if (!codesIn(line)) continue;
    const whole = clean.get(bare(line));
    const found = whole ? [whole] : line.split('&#xA;').map((part) => clean.get(bare(part))); // (that was a line break)
    if (found.every(Boolean)) now.set(line, found.join('\n'));
  }
  return [base, ...texts].map((text) => text.split('\n').map((line) => now.get(line) ?? line).join('\n'));
}

/** `mine` and `theirs` both started from `base`: a text with the changes of both. Where they clash, mine comes first. */
export function merge3(base, mine, theirs) {
  if (base !== mine && base !== theirs && codesIn(base)) [base, mine, theirs] = withoutCodes(base, mine, theirs);
  if (theirs === base || mine === theirs) return mine;
  if (mine === base) return theirs;
  const simple = onePlace(base, mine, theirs);
  if (simple !== null) return simple;
  // Compare whole lines: make sure every text ends with a newline, and put it back as it was after.
  const [b, m, t] = [base, mine, theirs].map((x) => linesOf(!x || x.endsWith('\n') ? x : `${x}\n`));
  const merged = weave(b, pieces(b, m), pieces(b, t), linesMeet).join('');
  return merged.endsWith('\n') && !mine.endsWith('\n') && !theirs.endsWith('\n') ? merged.slice(0, -1) : merged;
}

export const sameText = (a, b) => a.title === b.title && a.content === b.content;

/** The same for a note's title and text. A title is one line: theirs, unless only mine changed. */
export function mergeNote(base, mine, theirs) {
  return {
    title: theirs.title === base.title ? mine.title : theirs.title,
    content: merge3(base.content, mine.content, theirs.content),
  };
}

// Half of a character outside the basic range (most emoji): the two halves must stay together.
const HIGH = /[\ud800-\udbff]/;
const LOW = /[\udc00-\udfff]/;

// What makes a line the same one: not its number in a numbered list, which a new item above changes, and not whether it
// is the last line of the text.
const asLine = (line) => line.replace(/^([ \t]*)\d+(?=[.)])/, '$1').replace(/\n$/, '');

/**
 * What turned a into b, as small edits: [start, end, new text] in a's offsets, last first, so that making one doesn't
 * move the ones still to come. What stayed the same in between (the items below a new one in a numbered list, the ones
 * a ticked item moved past, the end of a line cut in two) is left alone: someone else may be typing there.
 */
export function edits(a, b, [split, ...smaller] = [linesOf, wordsOf]) {
  if (a === b) return [];
  let [p, s] = ends(a, b);
  if (p && HIGH.test(a[p - 1])) p--;
  if (s && LOW.test(a[a.length - s])) s--;
  const whole = [p, a.length - s, b.slice(p, b.length - s)];
  if (!split || whole[0] === whole[1] || !whole[2]) return [whole];
  // Only the lines the change is in.
  const from = p ? a.lastIndexOf('\n', p - 1) + 1 : 0;
  const to = a.indexOf('\n', whole[1]) + 1;
  const rest = to && a.length - to;
  const old = split(a.slice(from, a.length - rest));
  const now = split(b.slice(from, b.length - rest));
  const cut = (list, deep) => {
    const out = [];
    let at = from;
    let i = 0;
    let j = 0;
    const upTo = (i2, j2) => {
      const was = old.slice(i, i2).join('');
      for (const [x, y, text] of edits(was, now.slice(j, j2).join(''), deep || (i2 - i === 1 && j2 - j === 1) ? smaller : []).reverse()) out.push([at + x, at + y, text]);
      at += was.length;
      i = i2;
      j = j2;
    };
    for (const [start, end, { length }] of [...list, [old.length, old.length, []]]) {
      while (i < start) upTo(i + 1, j + 1);
      upTo(end, j + length);
    }
    return out.reverse();
  };
  const lines = old.map(asLine);
  const list = changes(lines, now.map(asLine));
  const gone = (l) => l.reduce((n, [start, end]) => n + end - start, 0);
  const less = (x, y) => (gone(y) < gone(x) ? y : x);
  const best = less([whole], cut(finer(lines, list)));
  // A line cut in two, or two joined: comparing the words of all of them together takes less text out.
  return gone(best) && list.some(([start, end, { length }]) => end - start !== length) ? less(best, cut(list, true)) : best;
}

/**
 * The same, with whole lines where it can be read so: a new item right above another one is "\n- " after the line above, and
 * just as well after the "\n- " of the next. Whoever types into it would then write between the parts of someone else's
 * line, and undo leaves the wrong halves. So new lines are put in right after the line above them, and lines that go do so
 * from there: a new item made under one that someone removes would run into the next one.
 */
export function lineEdits(a, b) {
  const list = edits(a, b);
  return list.map(([start, end, added], i) => {
    const change = [start, end, added];
    let lines = added || a.slice(start, end);
    if ((added && end > start) || !lines.includes('\n')) return change;
    const least = Math.max(list[i + 1]?.[1] ?? 0, start - lines.length);
    for (let at = start; at > least && a[at - 1] === lines.at(-1); ) {
      lines = a[--at] + lines.slice(0, -1);
      if (lines[0] === '\n') change.splice(0, 3, at, at + end - start, added && lines);
    }
    return change;
  });
}

// Where an offset is after those edits: unchanged around them, else as close as they allow.
function shift(list, o) {
  let out = o;
  for (const [start, end, text] of list) {
    if (o <= start) continue;
    out += o >= end ? text.length - (end - start) : Math.min(0, start + text.length - o);
  }
  return out;
}

/** Where an offset in the old text is in the new one. */
export const shiftOffset = (a, b, o) => (a == null ? o : shift(edits(a, b), o));

/** Where the change that turned a into b ends in b: the caret goes there when something is taken back. */
export function changeEnd(a, b) {
  const [last] = edits(a, b);
  return b.length - a.length + (last ? last[1] : a.length);
}

/** The edit that made `next` from `was`, made on `now`: `was` with something else changed in it, which stays. `by`: edits, or lineEdits. */
export function rebase(was, next, now, by = edits) {
  if (now === was) return next;
  const moved = by(was, now);
  const whole = (text, at) => (LOW.test(text[at] || '') ? Math.max(at - 1, 0) : at);
  let out = now;
  for (const [start, end, put] of by(was, next)) {
    const to = whole(now, shift(moved, end));
    let from = shift(moved, start);
    // What was put in right before the replaced text stays: the place after its first letter moved past it.
    if (end > start) from = Math.max(from, Math.min(shift(moved, start + 1) - 1, to));
    from = whole(now, from);
    out = out.slice(0, from) + put + out.slice(Math.max(from, to));
  }
  return out;
}
