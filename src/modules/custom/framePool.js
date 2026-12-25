// Which module code blocks have a running frame. Each frame is a page of its own, and how much it needs is up
// to the module, so at most MAX_FRAMES run at once however long the note is; the other blocks show their code.
// Blocks on screen come first, then blocks about to be, then the ones that were on screen last, so scrolling
// back is instant while there is room. A tall screen full of small blocks may go up to MAX_VISIBLE, so blocks
// side by side don't differ in how they show.
import { afterTransition } from '../../motion';

export const MAX_FRAMES = 6;
export const MAX_VISIBLE = 12;
// Start a frame this far before its block scrolls into view.
const AHEAD = 300;
// Wait a moment before starting frames, so flinging through a long note starts only the ones it stops at.
const SETTLE = 90;

const FAR = 4;
/**
 * The blocks that should have a frame, out of [{ visible, near, has, distance, seen }]: visible ones with a
 * frame, visible ones, near ones with a frame, near ones, then others that still have one, most recently
 * seen first. Blocks that are far away never get a new frame.
 */
export function pick(blocks, max = MAX_FRAMES, most = MAX_VISIBLE) {
  const limit = Math.max(max, Math.min(most, blocks.filter((b) => b.visible).length));
  const rank = (b) => (b.visible ? (b.has ? 0 : 1) : b.near ? (b.has ? 2 : 3) : FAR);
  return blocks
    .map((b) => ({ b, r: rank(b) }))
    .filter(({ b, r }) => r < FAR || b.has)
    .sort((x, y) => x.r - y.r || (x.r === FAR ? y.b.seen - x.b.seen : x.b.distance - y.b.distance))
    .slice(0, limit)
    .map(({ b }) => b);
}

const blocks = new Map(); // element -> block
let observers = null;
let timer = null;
let clock = 0;

function allot() {
  const mid = window.innerHeight / 2;
  for (const b of blocks.values()) {
    const r = b.el.getBoundingClientRect();
    b.distance = Math.abs((r.top + r.bottom) / 2 - mid);
  }
  const chosen = new Set(pick([...blocks.values()]));
  // Free frames before starting others, so there are never more than the limit.
  for (const on of [false, true]) {
    for (const b of blocks.values()) {
      if (chosen.has(b) !== on || b.has === on) continue;
      b.has = on;
      b.set(on);
    }
  }
}

function schedule() {
  clearTimeout(timer);
  // Not while a page transition runs: a frame starting in the middle of it drops frames.
  timer = setTimeout(() => afterTransition(() => blocks.size && allot()), SETTLE);
}

function watch(margin, key) {
  return new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        const b = blocks.get(e.target);
        if (!b) continue;
        b[key] = e.isIntersecting;
        if (key === 'visible' && !e.isIntersecting) b.seen = ++clock;
      }
      schedule();
    },
    // scrollMargin: the same head start where the page scrolls in a pane of its own (ignored where unknown).
    { rootMargin: `${margin}px 0px`, scrollMargin: `${margin}px 0px` },
  );
}

// Selecting text or dragging something across a frame would get stuck in it (the frame takes the pointer),
// so frames let the pointer through while a button is held down outside them.
const INERT = 'module-frames-inert';
const down = (e) => e.pointerType === 'mouse' && document.documentElement.classList.add(INERT);
const up = () => document.documentElement.classList.remove(INERT);
/** For the frame's `sx`: see above. */
export const inertSx = { [`html.${INERT} &`]: { pointerEvents: 'none' } };

/**
 * Asks for a frame for the block in `el`: `set(true)` when it may start one and `set(false)` when it must
 * let it go. Returns a function that leaves the pool.
 */
export function joinPool(el, set) {
  observers ??= [watch(AHEAD, 'near'), watch(0, 'visible')];
  if (!blocks.size) {
    document.addEventListener('pointerdown', down, true);
    for (const t of ['pointerup', 'pointercancel', 'dragend']) document.addEventListener(t, up, true);
  }
  blocks.set(el, { el, set, near: false, visible: false, has: false, seen: 0, distance: 0 });
  observers.forEach((o) => o.observe(el));
  return () => {
    observers.forEach((o) => o.unobserve(el));
    blocks.delete(el);
    if (blocks.size) schedule();
    else {
      document.removeEventListener('pointerdown', down, true);
      for (const t of ['pointerup', 'pointercancel', 'dragend']) document.removeEventListener(t, up, true);
      up();
    }
  };
}
