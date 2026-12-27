// Overlay scrollbars for computers. Native scrollbars on Windows and Linux (and on macOS once
// they're styled) take 12 to 17px from the layout. Here they're hidden, and a thin thumb is drawn
// over the edge of whatever is scrolling instead, like on phones and macOS: it appears while the
// area scrolls or the pointer moves over it, fades after a moment, and can be dragged.
// Phones and tablets keep their own scrollbars, which already overlay the content.

/** A media query: the person has a mouse or a trackpad. */
export const MOUSE = '(hover: hover) and (pointer: fine)';
const HIDE_AFTER = 900;
const MIN_THUMB = 32;

function css() {
  const s = document.createElement('style');
  s.textContent = `
@media ${MOUSE} {
  html, body, * { scrollbar-width: none; }
  *::-webkit-scrollbar { width: 0 !important; height: 0 !important; background: transparent; }
}
.osb-thumb {
  position: fixed; z-index: 2147483000; border-radius: 6px; background: currentColor;
  opacity: 0; transition: opacity 200ms linear, width 120ms ease, height 120ms ease;
  pointer-events: none; touch-action: none; box-sizing: border-box;
}
.osb-thumb.osb-on { opacity: .32; pointer-events: auto; }
.osb-thumb.osb-on:hover, .osb-thumb.osb-drag { opacity: .5; }
.osb-thumb.osb-y { width: 6px; }
.osb-thumb.osb-y:hover, .osb-thumb.osb-y.osb-drag { width: 9px; }
.osb-thumb.osb-x { height: 6px; }
.osb-thumb.osb-x:hover, .osb-thumb.osb-x.osb-drag { height: 9px; }
@media (prefers-reduced-motion: reduce) { .osb-thumb { transition: none; } }
`;
  document.head.appendChild(s);
}

const root = () => document.scrollingElement || document.documentElement;
const canScroll = (el, axis) => {
  if (axis === 'y' ? el.scrollHeight <= el.clientHeight + 1 : el.scrollWidth <= el.clientWidth + 1) return false;
  if (el === root()) return true;
  const o = getComputedStyle(el)[axis === 'y' ? 'overflowY' : 'overflowX'];
  return o === 'auto' || o === 'scroll';
};
// The nearest element that scrolls on this axis, starting from a node.
function scrollerOf(node, axis) {
  for (let el = node instanceof Element ? node : node?.parentElement; el && el !== document.body && el !== document.documentElement; el = el.parentElement) {
    if (el.classList?.contains('osb-thumb')) return null;
    if (canScroll(el, axis)) return el;
  }
  return canScroll(root(), axis) ? root() : null;
}

const bars = new Map(); // `${axis}` + element -> state
let hovering = null;

// A title bar pinned (sticky or fixed) to the top of a scrolling area covers its top edge: the track
// starts below it. Pages in the rail layout and the panes keep their bar outside the scroller (Page.jsx),
// so this is for the window on narrow layouts and full-screen dialogs.
function topInset(el, x0, y0) {
  const isRoot = el === root();
  for (const hit of document.elementsFromPoint(x0 + el.clientWidth - 8, y0 + 2)) {
    if (hit.classList.contains('osb-thumb')) continue;
    for (let n = hit; n && n !== el && n !== document.body; n = n.parentElement) {
      const pos = getComputedStyle(n).position;
      if (pos === 'sticky' || pos === 'fixed') {
        if (!isRoot && !el.contains(n)) return 0;
        const b = n.getBoundingClientRect().bottom - y0;
        return b > 0 && b < el.clientHeight / 2 ? b : 0;
      }
    }
    return 0;
  }
  return 0;
}

// Where the thumb goes, measured from the right (or bottom) edge so it grows inwards on hover.
function geometry(el, axis) {
  const isRoot = el === root();
  const r = isRoot ? { top: 0, left: 0 } : el.getBoundingClientRect();
  const x0 = isRoot ? 0 : r.left + el.clientLeft;
  const y0 = isRoot ? 0 : r.top + el.clientTop;
  if (axis === 'y') {
    const inset = topInset(el, x0, y0);
    const track = el.clientHeight - inset;
    const size = Math.max(MIN_THUMB, (track * el.clientHeight) / el.scrollHeight);
    const max = el.scrollHeight - el.clientHeight;
    const pos = max > 0 ? (el.scrollTop / max) * (track - size) : 0;
    return { right: window.innerWidth - (x0 + el.clientWidth) + 3, top: y0 + inset + pos + 2, size: size - 4, ratio: max / Math.max(1, track - size), edge: x0 + el.clientWidth };
  }
  const view = el.clientWidth;
  const size = Math.max(MIN_THUMB, (view * view) / el.scrollWidth);
  const max = el.scrollWidth - view;
  const pos = max > 0 ? (Math.abs(el.scrollLeft) / max) * (view - size) : 0;
  return { left: x0 + pos + 2, bottom: window.innerHeight - (y0 + el.clientHeight) + 3, size: size - 4, ratio: max / Math.max(1, view - size) };
}

function barFor(el, axis) {
  let b = bars.get(el)?.[axis];
  if (b) return b;
  const t = document.createElement('div');
  t.className = `osb-thumb osb-${axis}`;
  t.setAttribute('aria-hidden', 'true');
  document.body.appendChild(t);
  b = { el, axis, t, timer: 0, drag: null };
  const entry = bars.get(el) || {};
  entry[axis] = b;
  bars.set(el, entry);
  t.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    t.setPointerCapture(e.pointerId);
    b.drag = { start: axis === 'y' ? e.clientY : e.clientX, scroll: axis === 'y' ? el.scrollTop : el.scrollLeft, ratio: geometry(el, axis).ratio };
    t.classList.add('osb-drag');
  });
  t.addEventListener('pointermove', (e) => {
    if (!b.drag) return;
    const d = (axis === 'y' ? e.clientY : e.clientX) - b.drag.start;
    if (axis === 'y') el.scrollTop = b.drag.scroll + d * b.drag.ratio;
    else el.scrollLeft = b.drag.scroll + d * b.drag.ratio;
  });
  const end = () => {
    b.drag = null;
    t.classList.remove('osb-drag');
    hideLater(b);
  };
  t.addEventListener('pointerup', end);
  t.addEventListener('pointercancel', end);
  t.addEventListener('pointerenter', () => clearTimeout(b.timer));
  t.addEventListener('pointerleave', () => hideLater(b));
  return b;
}

function place(b) {
  const { el, axis, t } = b;
  if (!el.isConnected || !canScroll(el, axis)) return hide(b, true);
  const g = geometry(el, axis);
  if (axis === 'y') {
    t.style.right = `${g.right}px`;
    t.style.top = `${g.top}px`;
    t.style.height = `${g.size}px`;
  } else {
    t.style.left = `${g.left}px`;
    t.style.bottom = `${g.bottom}px`;
    t.style.width = `${g.size}px`;
  }
  t.classList.add('osb-on');
}
function hide(b, remove) {
  clearTimeout(b.timer);
  b.t.classList.remove('osb-on');
  if (remove || !b.el.isConnected) {
    b.t.remove();
    const entry = bars.get(b.el);
    if (entry) delete entry[b.axis];
    if (entry && !entry.x && !entry.y) bars.delete(b.el);
  }
}
function hideLater(b) {
  clearTimeout(b.timer);
  b.timer = setTimeout(() => {
    if (b.drag || b.t.matches(':hover') || hovering === b.el) return hideLater(b);
    hide(b, !b.el.isConnected);
  }, HIDE_AFTER);
}
function show(el, axis) {
  const b = barFor(el, axis);
  place(b);
  hideLater(b);
}

export function installOverlayScrollbars() {
  if (typeof window === 'undefined' || !window.matchMedia?.(MOUSE).matches) return;
  css();
  let frame = 0;
  const pending = new Set();
  document.addEventListener(
    'scroll',
    (e) => {
      const el = e.target === document ? root() : e.target;
      if (!(el instanceof Element)) return;
      pending.add(el);
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        for (const s of pending) {
          if (canScroll(s, 'y')) show(s, 'y');
          // Sideways rows of chips hide their bar on purpose; only taller areas get one.
          if (canScroll(s, 'x') && s.clientHeight > 80) show(s, 'x');
        }
        pending.clear();
      });
    },
    { capture: true, passive: true },
  );
  // Bringing the pointer near the right edge of a scrolling area shows its bar, so it can be grabbed.
  let moveFrame = 0;
  document.addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType !== 'mouse' || moveFrame) return;
      moveFrame = requestAnimationFrame(() => {
        moveFrame = 0;
        const target = document.elementFromPoint(e.clientX, e.clientY);
        if (!target || target.classList.contains('osb-thumb')) return;
        const el = scrollerOf(target, 'y');
        const near = el && e.clientX >= geometry(el, 'y').edge - 24;
        hovering = near ? el : null;
        if (near) show(el, 'y');
      });
    },
    { passive: true },
  );
  window.addEventListener('resize', () => bars.forEach((entry) => Object.values(entry).forEach((b) => b.t.classList.contains('osb-on') && place(b))));
}
