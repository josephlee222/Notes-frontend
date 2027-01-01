// Changes to a text, as CodeMirror has them: [{ from, to?, insert? }], all of them about the text as it was.

/** The text after these changes. */
export function applyChanges(text, changes) {
  let out = '';
  let at = 0;
  for (const { from, to = from, insert = '' } of [...changes].sort((a, b) => a.from - b.from || (a.to ?? a.from) - (b.to ?? b.from))) {
    out += text.slice(at, from) + insert;
    at = to;
  }
  return out + text.slice(at);
}

/** What is different between two pieces, without what is the same at both ends. Null when nothing is. */
function between(a, b, offset = 0) {
  if (a === b) return null;
  let start = 0;
  const most = Math.min(a.length, b.length);
  while (start < most && a[start] === b[start]) start++;
  let end = 0;
  while (end < most - start && a[a.length - 1 - end] === b[b.length - 1 - end]) end++;
  // (Not through the middle of a letter that takes two.)
  if (start && /[\uD800-\uDBFF]/.test(a[start - 1])) start--;
  if (end && /[\uDC00-\uDFFF]/.test(a[a.length - end])) end--;
  return { from: offset + start, to: offset + a.length - end, insert: b.slice(start, b.length - end) };
}

/** Lines × lines that are compared; over that it is one change. */
export const MOST = 1_000_000;
/** The changes that make b of a, small ones: so the cursor and what is folded stay where they are when a name changes in several places. */
export function changesBetween(a, b) {
  const whole = between(a, b);
  if (!whole || !whole.insert.includes('\n') || !a.slice(whole.from, whole.to).includes('\n')) return whole ? [whole] : [];
  // From here on by lines, of the part that is different.
  const start = a.lastIndexOf('\n', whole.from - 1) + 1;
  const [endA, endB] = [a.length - whole.to, a.length - whole.to].map((left, i) => {
    const text = i ? b : a;
    const next = text.indexOf('\n', text.length - left);
    return next < 0 ? text.length : next;
  });
  const [x, y] = [a.slice(start, endA).split('\n'), b.slice(start, endB).split('\n')];
  const pairs = x.length === y.length ? x.map((_, i) => [i, i]) : x.length * y.length > MOST ? null : sameLines(x, y);
  if (!pairs) return [whole];
  const changes = [];
  const at = [0]; // where each line begins
  for (const line of x) at.push(at.at(-1) + line.length + 1);
  let [i, j] = [0, 0];
  const put = (toI, toJ) => {
    // Lines i to toI became lines j to toJ.
    if (i === toI && j === toJ) return;
    const lines = (all, from, to) => all.slice(from, to).join('\n');
    if (i === x.length) changes.push({ from: endA, to: endA, insert: `\n${lines(y, j)}` });
    else if (j === y.length) changes.push({ from: start + at[i] - 1, to: endA, insert: '' });
    else if (toI === x.length && toJ === y.length) changes.push(between(lines(x, i), lines(y, j), start + at[i]));
    else changes.push(between(x.slice(i, toI).map((l) => `${l}\n`).join(''), y.slice(j, toJ).map((l) => `${l}\n`).join(''), start + at[i]));
  };
  for (const [nextI, nextJ] of [...pairs, [x.length, y.length]]) {
    put(nextI, nextJ);
    if (nextI < x.length && x[nextI] !== y[nextJ]) changes.push(between(x[nextI], y[nextJ], start + at[nextI]));
    [i, j] = [nextI + 1, nextJ + 1];
  }
  return changes.filter(Boolean);
}

/** The longest run of lines that both have, as pairs of their places. */
export function sameLines(x, y) {
  const width = y.length + 1;
  const best = new Uint32Array((x.length + 1) * width);
  for (let i = x.length - 1; i >= 0; i--) for (let j = y.length - 1; j >= 0; j--) best[i * width + j] = x[i] === y[j] ? best[(i + 1) * width + j + 1] + 1 : Math.max(best[(i + 1) * width + j], best[i * width + j + 1]);
  const pairs = [];
  for (let i = 0, j = 0; i < x.length && j < y.length; ) {
    if (x[i] === y[j]) pairs.push([i++, j++]);
    else if (best[(i + 1) * width + j] >= best[i * width + j + 1]) i++;
    else j++;
  }
  return pairs;
}
