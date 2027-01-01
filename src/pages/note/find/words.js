// Looking for words in a text as people see it, cut into pieces: a paragraph, a table's cell, a line. A match is always
// inside one of them.
import { fold, letters } from '../../../fold';

// Phones type curly quotes and keyboards straight ones.
const straight = (text) => text.replace(/[‘’]/g, "'").replace(/[“”]/g, '"');
const plain = (text) => fold(straight(text));

/** What is looked for, the way pieces are compared: '' for nothing. (Phones put a space after a word they complete.) */
export const wanted = (typed) => plain(typed).trim();

/** A piece of the text, ready to be looked in as often as someone types a letter. */
export const piece = (text, own) => ({ ...own, text, folded: plain(text) });

/** Where `words` (see wanted) are in a piece, as it is written: [[from, to], ...]. */
export function placesIn({ text, folded }, words) {
  const all = (inText) => {
    const found = [];
    for (let i = inText.indexOf(words); i >= 0; i = inText.indexOf(words, i + words.length)) found.push([i, i + words.length]);
    return found;
  };
  const found = all(folded);
  // Folding nearly always leaves every letter where it is. Where it doesn't, it takes ten times as long to say which was which.
  const exactly = ([from, to]) => plain(text.slice(from, to)) === words && (to === text.length || plain(text.slice(from, to + 1)) !== words);
  if (!found.length || (folded.length === text.length && found.every(exactly))) return found;
  const { folded: exact, at } = letters(straight(text));
  return at ? all(exact).map(([from, to]) => [at[from][0], at[to - 1][1]]) : found;
}

/**
 * All matches in the pieces of a text, in order: { piece, from, to, at }. from and to are places in the piece, at is the one
 * in the whole text (see whole).
 */
export function matchesIn(pieces, words) {
  const found = [];
  let at = 0;
  for (const piece of pieces) {
    if (words) for (const [from, to] of placesIn(piece, words)) found.push({ piece, from, to, at: at + from });
    at += piece.text.length + 1;
  }
  return found;
}

export const whole = (pieces) => pieces.map((p) => p.text).join('\n');

/** Where a place in a whole text went as that was changed (was, now). */
export function moved(was, now, at) {
  let same = 0;
  while (same < at && was[same] === now[same]) same++;
  if (same === at) return at;
  const longer = now.length - was.length;
  let end = was.length;
  while (end > at && was[end - 1] === now[end - 1 + longer]) end--;
  if (end === at) return at + longer;
  // Changed before it and behind it, as by a sync: it went with its line (of those that read the same the first, or second...).
  const lines = was.split('\n');
  const row = was.slice(0, at).split('\n').length - 1;
  const start = lines.slice(0, row).reduce((n, line) => n + line.length + 1, 0);
  let n = lines.slice(0, row).filter((line) => line === lines[row]).length;
  let place = at + longer;
  let from = 0;
  for (const line of now.split('\n')) {
    if (line === lines[row]) {
      place = from + at - start;
      if (!n--) break;
    }
    from += line.length + 1;
  }
  return place;
}

/** The first of `list` (in order) that isn't before something, or the first of all when every one is. */
export function firstFrom(list, isBefore) {
  let [low, high] = [0, list.length];
  while (low < high) {
    const mid = (low + high) >> 1;
    if (isBefore(list[mid])) low = mid + 1;
    else high = mid;
  }
  return low < list.length ? low : 0;
}

/** A match with the words around it, for screen readers. */
export function around({ piece: { text }, from, to }) {
  const [start, end] = [from - 40, to + 40];
  const before = start > 0 ? text.slice(start, from).replace(/^\S*\s/, '') : text.slice(0, from);
  return before + text.slice(from, end).replace(end < text.length ? /\s\S*$/ : '', '');
}
