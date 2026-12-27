// Editing Markdown as text: what the format buttons, Enter and Tab do in the Markdown field. Every function looks at the
// text and the selection and returns the change to make, { from, to, text, sel: [start, end] }, or null for none.

// A line's marks: quote signs, indent, then a heading's or a list item's.
const MARKS = /^((?:[ \t]*> ?)*)([ \t]*)(?:(#{1,6}[ \t]+)|(?:([-*+])|(\d{1,9})([.)]))([ \t]+)(\[[ xX]\](?:[ \t]+|$))?)?/;
function read(line) {
  const [all, quote, indent, heading = '', bullet, number, dot, gap = '', box = ''] = MARKS.exec(line);
  const sign = bullet || (number ? number + dot : '');
  return { all, quote, indent, heading, bullet, number: number && Number(number), dot, sign, gap, box, item: !!sign, rest: line.slice(all.length), width: columns(indent) };
}
const write = (l) => l.quote + l.indent + l.heading + (l.bullet || (l.number == null ? '' : l.number + l.dot)) + l.gap + l.box + l.rest;
const columns = (s) => [...s].reduce((n, c) => (c === '\t' ? n + 4 - (n % 4) : n + 1), 0);

const lineAt = (text, at) => text.slice(0, at).split('\n').length - 1;
const startOf = (lines, i) => lines.slice(0, i).reduce((n, l) => n + l.length + 1, 0);
const inCode = (lines, i) => lines.slice(0, i).filter((l) => /^\s*(```|~~~)/.test(l)).length % 2 === 1;
// The lines a selection covers: not the one it only ends at the start of.
function covered(text, start, end) {
  const first = lineAt(text, start);
  return [first, Math.max(first, lineAt(text, end) - (end > start && text[end - 1] === '\n' ? 1 : 0))];
}

/** The smallest change that makes `b` of `a`. */
export function difference(a, b) {
  const n = Math.min(a.length, b.length);
  let p = 0;
  while (p < n && a[p] === b[p]) p++;
  let s = 0;
  while (s < n - p && a[a.length - 1 - s] === b[b.length - 1 - s]) s++;
  // Not between the two halves of an emoji.
  if (/[\ud800-\udbff]/.test(a[p - 1] || '')) p--;
  if (/[\udc00-\udfff]/.test(a[a.length - s] || '')) s--;
  return { from: p, to: a.length - s, text: b.slice(p, b.length - s) };
}
const lineChange = (text, lines, sel) => ({ ...difference(text, lines.join('\n')), sel });

/** Text put around the selection (or around `placeholder`): bold, a link. Marks that are there already come off. */
export function wrap(text, start, end, before, after = '', placeholder = '') {
  const same = before && before === after;
  if (same) {
    // Spaces at the edge stay outside: "**word **" isn't bold in Markdown.
    const picked = text.slice(start, end);
    if (picked.trim()) {
      start += picked.length - picked.trimStart().length;
      end -= picked.length - picked.trimEnd().length;
    }
    const n = before.length;
    const has = (from, to) => text.slice(from, from + n) === before && text.slice(to - n, to) === before && to - from > 2 * n && (n > 1 || (text[from - 1] !== before && text[to] !== before && text[from + 1] !== before));
    const off = has(start - n, end + n) ? [start - n, end + n] : has(start, end) ? [start, end] : null;
    if (off) return { from: off[0], to: off[1], text: text.slice(off[0] + n, off[1] - n), sel: [off[0], off[1] - 2 * n] };
  }
  const inner = text.slice(start, end) || placeholder;
  return { from: start, to: end, text: before + inner + after, sel: [start + before.length, start + before.length + inner.length] };
}

/**
 * Turns `mark` ("## ", "- ", "- [ ] ", "1. ", "> ") on for every selected line, or off when all have it (with `stay` it
 * stays on then). An empty mark makes headings ordinary text.
 */
export function toggleLines(text, start, end, mark, stay = false) {
  const lines = text.split('\n');
  const [first, last] = covered(text, start, end);
  const want = read(mark);
  const quote = mark.trim() === '>';
  const picked = lines.slice(first, last + 1).map(read);
  // Empty lines between others stay so (in a quote they hold it together).
  const counts = (l) => (mark ? quote || last === first || l.item || l.heading || l.rest.trim() : l.heading);
  const has = (l) =>
    quote ? !!l.quote : want.heading ? l.heading.trim() === want.heading.trim() : l.item && !!l.bullet === !!want.bullet && !!l.box === !!want.box;
  const off = !stay && picked.filter(counts).every(has);
  const numbers = []; // for each indent, the last number used
  const above = first ? read(lines[first - 1]) : null;
  if (above?.number != null) numbers[above.width] = above.number;
  picked.forEach((l, i) => {
    if (!counts(l)) return;
    if (quote) l.quote = off ? l.quote.replace(/[ \t]*> ?/, '') : `> ${l.quote}`;
    else {
      const { item } = l;
      Object.assign(l, { heading: '', bullet: undefined, number: undefined, gap: '', box: '' });
      if (off) l.indent = item ? '' : l.indent;
      else {
        const { heading, bullet, number, dot, gap, box } = want;
        numbers.length = Math.min(numbers.length, l.width + 1); // deeper lists are over
        if (number != null) numbers[l.width] = (numbers[l.width] || 0) + 1;
        Object.assign(l, { heading, bullet, gap, box, dot, number: number == null ? undefined : numbers[l.width] });
        if (heading) l.indent = '';
      }
    }
    lines[first + i] = write(l);
  });
  const from = startOf(lines, first);
  if (last > first) return lineChange(text, lines, [from, from + lines.slice(first, last + 1).join('\n').length]);
  // One line: the caret stays with the text it was in.
  const was = text.split('\n')[first];
  const shift = lines[first].length - was.length;
  const keep = (at) => Math.max(from + read(lines[first]).all.length, at + shift);
  return lineChange(text, lines, [keep(start), keep(end)]);
}

// The items after line `i` on its level that count on from `next` do so from `next + by`.
function recount(lines, i, { width, quote }, next, by) {
  for (let k = i + 1; k < lines.length; k++) {
    const l = read(lines[k]);
    if (!lines[k].trim() || l.width > width) continue;
    if (l.width < width || l.quote !== quote || l.number !== next++) return;
    lines[k] = write({ ...l, number: l.number + by });
  }
}

/** Enter: a list, checklist or quote goes on; in an empty item or quote line it ends (a sub-item moves out first). */
export function newLine(text, at) {
  const lines = text.split('\n');
  const i = lineAt(text, at);
  const l = read(lines[i]);
  const from = startOf(lines, i);
  if ((!l.item && !l.quote) || at < from + l.all.length || inCode(lines, i)) return null;
  if (!l.rest.trim()) {
    if (l.item && l.width) return indentLines(text, at, at, true);
    const left = l.item ? l.quote : '';
    return { from, to: from + lines[i].length, text: left, sel: [from + left.length, from + left.length] };
  }
  const cut = at - from;
  const next = { ...l, number: l.number == null ? undefined : l.number + 1, box: l.box && '[ ] ', rest: lines[i].slice(cut).trimStart() };
  if (!l.item) next.indent = '';
  lines.splice(i, 1, lines[i].slice(0, cut), write(next));
  if (l.number != null) recount(lines, i + 1, l, l.number + 1, 1);
  const caret = at + 1 + write({ ...next, rest: '' }).length;
  return lineChange(text, lines, [caret, caret]);
}

/**
 * Tab and Shift+Tab in a list: the selected items move in or out a level, with what is under them. Null outside of
 * lists; where there is nothing to move under, a change that changes nothing.
 */
export function indentLines(text, start, end, out = false) {
  const lines = text.split('\n');
  const [first, chosen] = covered(text, start, end);
  const l = read(lines[first]);
  if (!l.item || inCode(lines, first)) return null;
  const none = { from: start, to: start, text: '', sel: [start, end] };
  // The item above that this one is under, or stands next to.
  let above = first - 1;
  let up = null;
  for (; above >= 0; above--) {
    if (!lines[above].trim()) continue;
    up = read(lines[above]);
    if (up.quote !== l.quote || (!up.item && !up.width)) up = null;
    if (!up || (up.item && (out ? up.width < l.width : up.width <= l.width))) break;
  }
  if (above < 0) up = null;
  if (out ? !l.width : !up || up.width < l.width) return none;
  const child = !out && read(lines[above + 1]); // what is under that one already says how far in
  const under = child && child.item && child.width > l.width && above + 1 < first;
  const indent = out ? up?.indent || '' : under ? child.indent : up.indent + ' '.repeat((up.sign + up.gap).length);

  let last = chosen;
  const deep = read(lines[chosen]).width;
  for (let k = chosen + 1; k < lines.length; k++) {
    if (!lines[k].trim()) continue;
    if (read(lines[k]).width <= deep) break;
    last = k;
  }
  // The kind and number it gets among its new neighbours: the last one before it there.
  let next = null;
  for (let k = first - 1; k >= (up ? above : 0) && !next; k--) {
    const x = read(lines[k]);
    if (x.item && x.width === columns(indent)) next = x;
  }
  let number = next?.number != null ? next.number + 1 : 1;
  let moved = 0;
  const marks = [];
  for (let k = first; k <= last; k++) {
    const x = read(lines[k]);
    if (!lines[k].trim()) continue;
    const root = x.item && x.width === l.width;
    const was = lines[k].length;
    x.indent = x.indent.startsWith(l.indent) ? indent + x.indent.slice(l.indent.length) : x.indent;
    if (root) {
      if (next) Object.assign(x, { bullet: next.bullet, dot: next.dot, number: next.number == null ? undefined : 0 });
      if (x.number != null) x.number = number++;
      moved++;
    }
    lines[k] = write(x);
    marks[k] = lines[k].length - was;
  }
  // Those that were after it (under it, once it is out), and those after it in its new place, count on.
  if (l.number != null) recount(lines, last, l, l.number + moved, (out ? 1 - l.number : 0) - moved);
  if (out && next?.number != null) recount(lines, last, next, next.number + 1, moved);
  const shift = (at) => {
    const i = lineAt(text, at);
    const from = startOf(text.split('\n'), i);
    const sum = marks.slice(0, i).reduce((n, m) => n + (m || 0), 0);
    return Math.max(from + sum, at + sum + (marks[i] || 0));
  };
  return lineChange(text, lines, [shift(start), shift(end)]);
}
