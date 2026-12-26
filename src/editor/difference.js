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
