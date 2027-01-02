// Masonry layout helpers: row-order placement and rendering a long list a batch at a time
// (Masonry.jsx draws the grid).
import { startTransition, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useAppearance } from '../appearance';
import { NotesPausedContext } from '../hooks';
import { forgetScroll } from '../motion/transitions';
import { cardText, columnsForText } from '../textScale';
import { beforeLeaving } from '../trail';
import { useLatest } from '../useLatest';
import { useShell } from './shell';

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

// What was on screen of a list when it was left, per history entry: { first, last } by index, what the list was of
// (scope), and how tall its cards were, with which text. Coming back draws those on its first frame, so the saved scroll
// position and the card a closing note shrinks into are there at once.
const visits = new Map();
const historyKey = () => (typeof history !== 'undefined' && history.state?.key) || 'default';

function remember(key, scope, root) {
  const visit = { scope, first: Infinity, last: -1, heights: new Map(), text: cardText() };
  for (const el of root?.querySelectorAll('[data-masonry-index]') || []) {
    const r = el.getBoundingClientRect();
    const i = Number(el.dataset.masonryIndex);
    visit.heights.set(el.dataset.glide, r.height);
    if (r.top < innerHeight) visit.last = Math.max(visit.last, i);
    if (r.bottom > 0) visit.first = Math.min(visit.first, i);
  }
  if (visit.last < 0) return visits.delete(key); // nothing of it is on screen
  visits.delete(key); // re-insert so the map stays in visit order, and keep the last visits
  visits.set(key, visit);
  if (visits.size > 30) visits.delete(visits.keys().next().value);
}

const AROUND = 20; // with gaps, how many cards are drawn at once on each side of the ones on screen

/**
 * How many of `total` items to render: `initial` at first, then `step` more whenever the browser is
 * idle, until all are in. Coming back to a history entry starts from how far down it was. `atLeast`
 * (an index) is always included. Many items that come at once later on (Undo, a search that is cleared) get
 * in the same way. Put `ref` on an element around the grids.
 *   gaps    a list that starts further down leaves out the cards above for as long: the third and fourth thing in the
 *           answer are the first card to draw and heightOf(id), how tall it was. Masonry takes both, and keeps the
 *           place of what comes before.
 *   scope   what the list is of. Another one is another list, which starts anew.
 *   revisit false: always starts from `atLeast`, whatever was on screen the last time.
 */
export function useProgressiveCount(total, { initial = 40, step = 60, atLeast = -1, gaps = false, scope = '', revisit = true } = {}) {
  const ref = useRef(null);
  const paused = useContext(NotesPausedContext);
  const start = (key) => {
    const known = revisit && visits.get(key)?.scope === scope && visits.get(key);
    const [first, last] = known ? [known.first, known.last] : [atLeast, atLeast];
    const from = gaps && first > 2 * AROUND ? first - AROUND : 0;
    return { key, scope, total, from, count: Math.max(initial, from, last + 1 + (gaps ? AROUND : step)), heights: known?.text === cardText() ? known.heights : undefined };
  };
  const [now, setNow] = useState(() => start(historyKey()));
  if (now.scope !== scope || (total && !now.total)) setNow(start(historyKey()));
  else if (now.total !== total) {
    const entry = historyKey(); // (one the Back button brought up needs them all at once)
    setNow({ ...now, total, entry, count: entry === now.entry && total - now.total > step ? Math.max(initial, now.total) : now.count });
  }
  const shown = Math.min(total, Math.max(now.count, atLeast + 1));
  const from = atLeast < 0 ? now.from : Math.min(now.from, atLeast);
  useEffect(() => {
    if (shown >= total && !from) return;
    const idle = window.requestIdleCallback || ((f) => setTimeout(f, 50));
    const cancel = window.cancelIdleCallback || clearTimeout;
    const more = from && shown < total ? step / 2 : step;
    const id = idle(() => startTransition(() => setNow((n) => ({ ...n, from: Math.max(0, from - more), count: Math.max(n.count, shown) + more }))), { timeout: 300 });
    return () => cancel(id);
    // (`now` too: when the list became another one in the same moment, more of the one before were asked for in vain.)
  }, [now, shown, total, step, from]);
  const shows = useLatest(now);
  useEffect(() => {
    if (!revisit) return undefined;
    const leave = () => ref.current && !paused?.current && remember(shows.current.key, shows.current.scope, ref.current);
    const stop = beforeLeaving(leave);
    window.addEventListener('resize', leave); // (turning a phone builds the list anew, see Glide)
    return () => {
      stop();
      window.removeEventListener('resize', leave);
    };
  }, [shows, paused, revisit]);
  // Another search was typed since: how far down the list was says nothing any more.
  useLayoutEffect(() => {
    if (revisit && visits.get(now.key) && visits.get(now.key).scope !== scope) forgetScroll(now.key);
  }, [now.key]); // eslint-disable-line react-hooks/exhaustive-deps
  return [shown, ref, from, (id) => now.heights?.get(id)];
}

// ---- Columns ----

/** The widest a page of cards gets. */
export const CARDS_MAX = 1760;
const GAP = 12;
/** Columns of about 280 px for cards on an area this wide: two on phones, three on small tablets, up to six. */
export const columnsFor = (width) => Math.min(6, Math.max(width < 620 ? 2 : 3, Math.round((Math.min(width, CARDS_MAX) - GAP) / (280 + GAP))));

/** How many columns of cards the page has room for: the window without the rail and the docked Labels panel. (Not measured
 *  on the page: a scrollbar that comes and goes would change it.) */
export function useColumns() {
  const { taken = 0 } = useShell();
  const look = useAppearance();
  const [width, setWidth] = useState(windowWidth);
  useEffect(() => {
    const resized = () => setWidth(windowWidth());
    resized();
    window.addEventListener('resize', resized);
    return () => window.removeEventListener('resize', resized);
  }, []);
  return columnsForText(columnsFor(width - taken), look);
}
const windowWidth = () => document.documentElement.clientWidth;
