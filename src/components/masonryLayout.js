// Masonry layout helpers: row-order placement and rendering a long list a batch at a time
// (Masonry.jsx draws the grid).
import { startTransition, useEffect, useLayoutEffect, useRef, useState } from 'react';

/** Split items into `columns` lists, each item to the shortest column so far. */
export function placeInColumns(items, columns, estimate) {
  const cols = Array.from({ length: Math.max(1, columns) }, () => []);
  const heights = cols.map(() => 0);
  items.forEach((item, index) => {
    let c = 0;
    for (let i = 1; i < cols.length; i++) if (heights[i] < heights[c] - 1) c = i;
    cols[c].push({ item, index });
    heights[c] += estimate(item) + 12;
  });
  return cols;
}

// How far down a list was on screen when it was left, per history entry, so coming back renders at
// least that many items on its first frame: the saved scroll position and the card a closing note
// shrinks into are then already there.
const shownAt = new Map();
const historyKey = () => (typeof history !== 'undefined' && history.state?.key) || 'default';

/** Index of the last item whose top is above the bottom of the screen. */
function lastOnScreen(root) {
  let last = -1;
  for (const el of root?.querySelectorAll('[data-masonry-index]') || []) {
    if (el.getBoundingClientRect().top < innerHeight) last = Math.max(last, Number(el.dataset.masonryIndex));
  }
  return last;
}

/**
 * How many of `total` items to render: `initial` at first, then `step` more whenever the browser is
 * idle, until all are in. Coming back to a history entry starts from how far down it was. `atLeast`
 * (an index) is always included. Many items that come at once later on (Undo, a search that is cleared) get
 * in the same way. Put `ref` on an element around the grids.
 */
export function useProgressiveCount(total, { initial = 40, step = 60, atLeast = -1 } = {}) {
  const [key] = useState(historyKey);
  const ref = useRef(null);
  const [count, setCount] = useState(() => Math.max(initial, (shownAt.get(key) ?? -1) + 1 + step));
  const [last, setLast] = useState({ total });
  if (last.total !== total) {
    const entry = historyKey();
    setLast({ total, entry });
    if (entry === last.entry && total - last.total > step) setCount(Math.max(initial, last.total));
  }
  const shown = Math.min(total, Math.max(count, atLeast + 1));
  useEffect(() => {
    if (shown >= total) return;
    const idle = window.requestIdleCallback || ((f) => setTimeout(f, 50));
    const cancel = window.cancelIdleCallback || clearTimeout;
    const id = idle(() => startTransition(() => setCount((c) => Math.max(c, shown) + step)), { timeout: 300 });
    return () => cancel(id);
  }, [shown, total, step]);
  // On leaving, remember how far down the list was on screen (the page is still attached here).
  useLayoutEffect(
    () => () => {
      shownAt.delete(key); // re-insert so the map stays in visit order, and keep the last 100 visits
      shownAt.set(key, lastOnScreen(ref.current));
      if (shownAt.size > 100) shownAt.delete(shownAt.keys().next().value);
    },
    [key],
  );
  return [shown, ref];
}
