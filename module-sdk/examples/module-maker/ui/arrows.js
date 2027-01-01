// Several buttons that are one stop for Tab, as people know it from radio buttons and toolbars: the arrow keys go from one to the next.
const WAYS = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] };

/**
 * Where an arrow key goes from `at`: the number of the next one, or -1 when the key isn't for this. boxes: where each is, { left, right, top, bottom }. Left and right go on in the order
 * they have, over the ends of rows; up and down to the one that is closest in the next row.
 */
export function nextOf(boxes, at, key) {
  if (key === 'Home') return 0;
  if (key === 'End') return boxes.length - 1;
  const [dx, dy] = WAYS[key] || [];
  if (dx) return Math.min(boxes.length - 1, Math.max(0, at + dx));
  if (!dy) return -1;
  const here = boxes[at];
  const middle = (here.left + here.right) / 2;
  const further = boxes.map((box, i) => ({ i, box, far: dy > 0 ? box.top - here.bottom : here.top - box.bottom })).filter(({ far }) => far > -4);
  if (!further.length) return at;
  const nearest = Math.min(...further.map(({ far }) => far));
  const row = further.filter(({ far }) => far < nearest + 8);
  return row.sort((a, b) => Math.abs((a.box.left + a.box.right) / 2 - middle) - Math.abs((b.box.left + b.box.right) / 2 - middle))[0].i;
}

const isPlain = (e) => !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey;
/** For onKeyDown of what is around them: the one that gets the focus, or nothing when the key wasn't for this. which: a selector for the buttons. */
export function goByArrows(e, which) {
  if (!isPlain(e)) return null;
  const all = [...e.currentTarget.querySelectorAll(which)];
  const at = all.indexOf(e.target.closest?.(which));
  if (at < 0) return null;
  const next = nextOf(all.map((one) => one.getBoundingClientRect()), at, e.key);
  if (next < 0) return null;
  e.preventDefault();
  if (next !== at) all[next].focus();
  return all[next];
}
