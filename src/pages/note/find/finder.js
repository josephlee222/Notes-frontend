import { scrollYOf } from '../../../components/pane';
import { bring, canPaint, paintAll, paintNow, reminder } from './show';
import { around, firstFrom, matchesIn, moved, wanted, whole } from './words';

const DRAWN = 500; // on each side of the current match; the others are only counted
const SETTLED = 400; // ms
const QUICK = 6; // ms: looking for the words takes no longer in most notes. Then it is done again with every letter typed in them,
const PAUSE = 250; // and in the longest ones only once nobody types for this long

/**
 * Finds words in the open note and goes from match to match.
 *   view      what the note is open in (views.js)
 *   selected  the words were selected in the note: their place is the first match. Else it is the first one in sight
 *   bar       the element that the matches must not hide behind, scroller: what the note scrolls in
 *   onFound   gets { count, now (from 1), text (the words around it) }, or null while nothing is looked for
 *   onFlash   marks a place in the Markdown for a moment: [start, end]
 */
export function finder({ view, selected, bar, scroller, onFound, onFlash }) {
  let words = '';
  let matches = [];
  let now = -1;
  let drawn = [0, 0]; // which of them are
  let text = ''; // the note's, as it was when it was last looked in
  let took = 0; // looking, the last time, in ms
  let waits = null; // { q, again, id }: the next time it looks
  let settle = 0;
  let follows = false; // the current match stays in sight, until the person scrolls

  const targetOf = (match) => view.range(match) || view.box?.(match);
  // Places on the page are kept as they are when it is scrolled to the top.
  const placeOf = (target) => {
    const { top, left, height } = target.getBoundingClientRect();
    return { top: top + scrollYOf(scroller), left, height };
  };
  // Where the person was when this began, or went to since: what is typed is looked for from there.
  const mine = selected && view.selection();
  let from = mine ? placeOf(mine) : { top: bar.getBoundingClientRect().bottom + scrollYOf(scroller), left: 0, height: 0 };
  const isBefore = (match) => {
    const target = targetOf(match);
    if (!target) return false;
    const { top, left, height } = placeOf(target);
    return top + height / 2 < from.top || (top < from.top + from.height / 2 && left < from.left - 1);
  };

  const follow = () => {
    const target = follows && !waits && matches[now] && targetOf(matches[now]);
    if (target) bring(target, bar, scroller);
  };
  const stopFollowing = () => (follows = false);

  // Match n is the current one. go: scroll there.
  const show = (n, go) => {
    now = n;
    const match = matches[n];
    const [low, high] = drawn;
    if (!match) paintAll([]);
    else if (n < low || n >= high || (low && n - low < 99) || (high < matches.length && high - n < 99)) {
      drawn = [Math.max(0, n - DRAWN), n + DRAWN];
      paintAll(matches.slice(...drawn).map(view.range).filter(Boolean));
    }
    paintNow(match && view.range(match));
    onFound(words ? { count: matches.length, now: n + 1, text: match && around(match) } : null);
    if (!match || !go) return;
    follows = true;
    follow();
    clearTimeout(settle);
    settle = setTimeout(follow, SETTLED); // (what was never drawn before may turn out higher or lower)
    if (canPaint) return;
    const offsets = view.offsets(match);
    if (offsets) onFlash(offsets);
    else view.box?.(match)?.animate({ backgroundColor: ['#ffb30080', '#ffb30000'] }, 1600);
  };

  const read = () => {
    const pieces = view.pieces();
    matches = matchesIn(pieces, words);
    text = whole(pieces);
    drawn = [0, 0];
  };

  // Brings match n out when it is folded away.
  const reach = (n) => {
    if (!view.unfold || !matches[n] || targetOf(matches[n])) return;
    view.unfold();
    read();
  };

  // Looks for q. again: the note changed, not q: the current match stays the one it is, and the page where it is.
  const look = (q, again) => {
    const began = performance.now();
    clearTimeout(waits?.id);
    waits = null;
    const was = again && matches[now] && { text, at: matches[now].at };
    words = wanted(q);
    read();
    const place = was ? moved(was.text, text, was.at) : null;
    const n = matches.length ? firstFrom(matches, place === null ? isBefore : ({ at }) => at < place) : -1;
    if (!again) reach(n);
    show(n, !again);
    took = performance.now() - began;
  };
  const lookIn = (wait, q, again) => {
    clearTimeout(waits?.id);
    waits = { q, again, id: setTimeout(look, wait, q, again) };
  };

  const resized = () => requestAnimationFrame(follow); // (after keyboardInset.js looked how high the keyboard is)
  const events = [[window, 'wheel', stopFollowing], [window, 'touchmove', stopFollowing], [window.visualViewport || window, 'resize', resized]];
  for (const [on, type, does] of events) on.addEventListener(type, does, { passive: true });
  // A reminder that rings now puts its bar over the text, which slides for a moment. (Not when the match isn't on the screen
  // any more: a scroll bar that was dragged doesn't tell.)
  const covered = () => matches[now] && targetOf(matches[now])?.getBoundingClientRect().bottom > bar.getBoundingClientRect().bottom && follow();
  const rings = new ResizeObserver(() => setTimeout(covered, SETTLED));
  if (reminder()) rings.observe(reminder());

  return {
    /** Looks for q in a moment, unless another one comes first. */
    look: (q, wait) => lookIn(wait, q),
    /** The note changed, or was drawn anew. */
    changed(q) {
      if (waits && !waits.again) return; // (it is about to look anyway)
      if (took < QUICK) return look(q, true);
      view.rest?.();
      lookIn(PAUSE, q, true);
    },
    /** On to the next match (1) or the one before (-1). Words that were just typed are looked for first. */
    step(by) {
      const typed = waits && !waits.again;
      if (waits) look(waits.q, waits.again);
      if (typed || !matches.length) return;
      const n = (now + by + matches.length) % matches.length;
      reach(n);
      show(n, true);
      const target = targetOf(matches[n]);
      if (target) from = placeOf(target);
    },
    /** The caret goes to the current match, and with focus so does the focus. False when there is none. */
    leave(focus) {
      const match = matches[now];
      if (!match) return false;
      const offsets = view.offsets(match);
      view.leave(match, focus);
      if (offsets) onFlash(offsets);
      return true;
    },
    stop() {
      follows = false;
      clearTimeout(waits?.id);
      clearTimeout(settle);
      rings.disconnect();
      for (const [on, type, does] of events) on.removeEventListener(type, does);
      paintAll([]);
      paintNow();
      view.stop?.();
    },
  };
}
