// Where two texts differ: [from, to, text], meaning that `was` with from..to replaced by `text` is `next`. Whole
// characters only: half an emoji on its own would be lost on the way to the other people editing the note.
const isLow = (c) => c >= 0xdc00 && c <= 0xdfff;

export function difference(was, next) {
  const most = Math.min(was.length, next.length);
  let from = 0;
  while (from < most && was[from] === next[from]) from++;
  if (isLow(was.charCodeAt(from)) || isLow(next.charCodeAt(from))) from = Math.max(from - 1, 0);
  let end = 0;
  while (end < most - from && was[was.length - 1 - end] === next[next.length - 1 - end]) end++;
  if (end && isLow(was.charCodeAt(was.length - end))) end--;
  return [from, was.length - end, next.slice(from, next.length - end)];
}

const MOST = 1e6; // lines compared with lines, at most
const linesOf = (text) => text.match(/[^\n]*\n|[^\n]+$/g) || [];

/**
 * The same as several small steps, first to last: [[from, to, text]], all counted in `was`. A line that moved is one
 * step that takes it out and one that puts it in; difference() would replace everything in between, and with it what
 * someone else is typing there at that moment.
 */
export function differences(was, next) {
  const [from, to, text] = difference(was, next);
  if (from === to && !text) return [];
  if (!text.includes('\n') && !was.slice(from, to).includes('\n')) return [[from, to, text]]; // typing, nearly always
  const start = from ? was.lastIndexOf('\n', from - 1) + 1 : 0;
  const stop = was.indexOf('\n', to);
  const end = stop < 0 ? was.length : stop + 1;
  const a = linesOf(was.slice(start, end));
  const b = linesOf(next.slice(start, next.length - (was.length - end)));
  if (a.length * b.length > MOST) return [[from, to, text]];
  // same[i][j]: how many lines from a[i] and b[j] on can stay as they are.
  const same = Array.from({ length: a.length + 1 }, () => new Uint32Array(b.length + 1));
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) same[i][j] = a[i] === b[j] ? same[i + 1][j + 1] + 1 : Math.max(same[i + 1][j], same[i][j + 1]);
  const steps = [];
  let at = start;
  for (let i = 0, j = 0; i < a.length || j < b.length; ) {
    if (i < a.length && a[i] === b[j]) {
      at += a[i++].length;
      j++;
      continue;
    }
    const first = at;
    let put = '';
    while ((i < a.length || j < b.length) && a[i] !== b[j]) {
      if (j === b.length || (i < a.length && same[i + 1][j] >= same[i][j + 1])) at += a[i++].length;
      else put += b[j++];
    }
    const [f, t, x] = difference(was.slice(first, at), put);
    steps.push([first + f, first + t, x]);
  }
  return steps;
}

/** Where an offset in `was` is after such steps: moved along with the text around it, else as close as they allow. */
export function shift(steps, offset) {
  let by = 0;
  for (const [from, to, text] of steps) {
    if (offset <= from) break;
    if (offset < to) return from + by + Math.min(offset - from, text.length);
    by += text.length - (to - from);
  }
  return offset + by;
}

/** `at`, or the place before it when that is in the middle of an emoji. */
const whole = (text, at) => (isLow(text.charCodeAt(at)) ? Math.max(at - 1, 0) : at);

/** The edit that made `next` from `was`, made on `now`: `was` with what someone else changed in it. */
export function rebase(was, next, now) {
  if (now === was) return next;
  const theirs = differences(was, now);
  return differences(was, next).reduceRight((text, [from, to, put]) => {
    const end = shift(theirs, to);
    let at = shift(theirs, from);
    // Text they put in right before the replaced one stays: the place after `from` moved past it.
    if (to > from) at = Math.max(at, Math.min(shift(theirs, from + 1) - 1, end));
    at = whole(text, at);
    return text.slice(0, at) + put + text.slice(Math.max(at, whole(text, end)));
  }, now);
}

/** Change a Yjs text from `was` to `next`, touching only what differs: what others type in between stays. */
export function applyDiff(ytext, was, next) {
  for (const [from, to, text] of differences(was, next).reverse()) {
    if (to > from) ytext.delete(from, to - from);
    if (text) ytext.insert(from, text);
  }
}
