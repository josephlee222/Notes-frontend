import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import { useLatest } from '../../useLatest';

const EASE = 'cubic-bezier(0.2, 0, 0, 1)'; // Material 3 standard easing
const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// DOM writes live outside the hook: they touch elements, never React state.
const setTransform = (el, t) => {
  el.style.transformOrigin = t ? `${t.ox}px ${t.oy}px` : '';
  el.style.transform = t ? `translate3d(${t.x}px, ${t.y}px, 0) scale(${t.k})` : '';
  el.style.willChange = t ? 'transform' : '';
};
const setTransition = (el, value) => {
  el.style.transition = value;
};
const scrollByPx = (el, dx, dy) => {
  el.scrollLeft += dx;
  el.scrollTop += dy;
};

// Zooming a scrollable document the way a photo viewer does: the point under the fingers stays
// under the fingers.
//
// While a gesture runs, the content is only scaled with a CSS transform (cheap and smooth); when it
// ends, the new zoom is committed, the layout grows or shrinks for real, and the scroll position is
// set in the same frame so that the point under the fingers lands where they are. The caller lays
// the content out so its size is exactly proportional to the zoom (no fixed gaps or padding inside
// `content`), which is what makes that one-step correction exact.
//
// Handles two-finger pinch (with panning while pinching), double tap, Ctrl + wheel and trackpad
// pinch, and gives `zoomTo` for buttons. `scroller` is the scrolling element, `content` the element
// inside it that scales.
export default function usePinchZoom({ scroller, content, zoom, setZoom, min, max, enabled = true }) {
  const zoomRef = useLatest(zoom);
  const pending = useRef(null); // { fx, fy, tx, ty }: content fraction to put at screen point tx, ty
  const gesture = useRef(null);
  const clamp = useCallback((z) => Math.min(max, Math.max(min, z)), [min, max]);

  const place = () => {
    const p = pending.current;
    const el = content.current;
    const sc = scroller.current;
    pending.current = null;
    gesture.current = null;
    if (!p || !el || !sc) return;
    setTransform(el, null);
    setTransition(el, '');
    const r = el.getBoundingClientRect();
    scrollByPx(sc, r.left + p.fx * r.width - p.tx, r.top + p.fy * r.height - p.ty);
  };
  // Commit a zoom, keeping the content point at screen (px, py) — measured on the untransformed
  // layout — at screen (tx, ty) afterwards.
  const commit = useCallback(
    (next, px, py, tx = px, ty = py) => {
      const el = content.current;
      next = clamp(next);
      if (!el) return;
      const r = el.getBoundingClientRect();
      // getBoundingClientRect includes any transform still applied; undo it for the fractions.
      const g = gesture.current?.base;
      const left = g ? g.left : r.left;
      const top = g ? g.top : r.top;
      const w = g ? g.width : r.width;
      const h = g ? g.height : r.height;
      pending.current = { fx: (px - left) / w, fy: (py - top) / h, tx, ty };
      if (next === zoomRef.current) {
        // Nothing to relayout: just drop the transform and put the point where it belongs.
        setTransform(el, null);
        setTransition(el, '');
        place();
      } else setZoom(next);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [clamp, setZoom],
  );

  // After the new zoom is laid out and before it is painted: fix the scroll position.
  useLayoutEffect(() => {
    if (pending.current) place();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zoom]);

  // Animated zoom about a screen point (buttons, double tap): scale with CSS, then commit.
  const zoomTo = useCallback(
    (next, cx, cy) => {
      const el = content.current;
      const sc = scroller.current;
      if (!el || !sc) return;
      next = clamp(next);
      const s = sc.getBoundingClientRect();
      const px = cx ?? s.left + s.width / 2;
      const py = cy ?? s.top + s.height / 2;
      if (next === zoomRef.current) return;
      const r = el.getBoundingClientRect();
      gesture.current = { base: { left: r.left, top: r.top, width: r.width, height: r.height } };
      if (reduced()) return commit(next, px, py);
      const k = next / zoomRef.current;
      setTransition(el, `transform 220ms ${EASE}`);
      setTransform(el, { ox: px - r.left, oy: py - r.top, x: 0, y: 0, k });
      const done = () => {
        el.removeEventListener('transitionend', done);
        clearTimeout(timer);
        if (gesture.current) commit(next, px, py);
      };
      const timer = setTimeout(done, 300);
      el.addEventListener('transitionend', done);
    },
    [clamp, commit, content, scroller, zoomRef],
  );

  useEffect(() => {
    const sc = scroller.current;
    if (!enabled || !sc) return;
    let raf = 0;
    let lastTap = null;
    const mid = (t) => ({ x: (t[0].clientX + t[1].clientX) / 2, y: (t[0].clientY + t[1].clientY) / 2 });
    const dist = (t) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY) || 1;
    const begin = (m, d) => {
      const el = content.current;
      if (!el) return null;
      setTransition(el, '');
      const r = el.getBoundingClientRect();
      gesture.current = {
        base: { left: r.left, top: r.top, width: r.width, height: r.height },
        m0: m,
        d0: d,
        k: 1,
        m,
        sx: sc.scrollLeft,
        sy: sc.scrollTop,
      };
      return gesture.current;
    };
    const draw = (force) => {
      raf = 0;
      const g = gesture.current;
      const el = content.current;
      if (!g || !el || (g.d0 == null && force !== true)) return;
      // The point first under the fingers (o) follows their midpoint; if the browser scrolled
      // anyway (a gesture that began as a one-finger scroll), make up for it.
      setTransform(el, {
        ox: g.m0.x - g.base.left,
        oy: g.m0.y - g.base.top,
        x: g.m.x - g.m0.x + (sc.scrollLeft - g.sx),
        y: g.m.y - g.m0.y + (sc.scrollTop - g.sy),
        k: g.k,
      });
    };
    const finish = () => {
      const g = gesture.current;
      if (!g || g.d0 == null) return;
      cancelAnimationFrame(raf);
      raf = 0;
      const el = content.current;
      const z = zoomRef.current;
      const next = clamp(z * g.k);
      const go = () => commit(next, g.m0.x, g.m0.y, g.m.x, g.m.y);
      g.d0 = null; // the gesture is over; ignore stray moves while settling
      // Pinched past a limit: spring back to it first, then commit.
      if (el && Math.abs(next / z - g.k) > 0.001 && !reduced()) {
        g.k = next / z;
        setTransition(el, `transform 180ms ${EASE}`);
        draw(true);
        const done = () => {
          el.removeEventListener('transitionend', done);
          clearTimeout(timer);
          if (gesture.current === g) go();
        };
        const timer = setTimeout(done, 260);
        el.addEventListener('transitionend', done);
      } else go();
    };

    const onStart = (e) => {
      if (e.touches.length === 2) {
        begin(mid(e.touches), dist(e.touches));
        lastTap = null;
      } else if (e.touches.length > 2) finish();
    };
    const onMove = (e) => {
      const g = gesture.current;
      if (!g || g.d0 == null || e.touches.length !== 2) return;
      if (e.cancelable) e.preventDefault();
      const z = zoomRef.current;
      // Past the limits the content gives a little, then springs back on release.
      const raw = (z * dist(e.touches)) / g.d0;
      const lo = min * 0.85;
      const hi = max * 1.15;
      g.k = Math.min(hi, Math.max(lo, raw)) / z;
      g.m = mid(e.touches);
      if (!raf) raf = requestAnimationFrame(draw);
    };
    const onEnd = (e) => {
      const g = gesture.current;
      if (g && g.d0 != null && e.touches.length < 2) {
        finish();
        return;
      }
      // Double tap: zoom in to 200% at the tap, or back to fit if already zoomed in.
      if (e.touches.length || e.changedTouches.length !== 1) return;
      const t = e.changedTouches[0];
      const now = performance.now();
      if (lastTap && now - lastTap.t < 300 && Math.hypot(t.clientX - lastTap.x, t.clientY - lastTap.y) < 30) {
        lastTap = null;
        if (e.cancelable) e.preventDefault();
        zoomTo(zoomRef.current > 1.05 ? 1 : 2, t.clientX, t.clientY);
      } else lastTap = { t: now, x: t.clientX, y: t.clientY };
    };
    // Safari's own pinch events would zoom the whole page.
    const stop = (e) => e.preventDefault();

    // Ctrl + wheel and trackpad pinch (which browsers send as Ctrl + wheel): scale with CSS while
    // the wheel turns, commit a moment after it stops.
    let wheelTimer = 0;
    const onWheel = (e) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      let g = gesture.current;
      if (!g || g.d0 == null) g = begin({ x: e.clientX, y: e.clientY }, 1);
      if (!g) return;
      const z = zoomRef.current;
      // Trackpad pinches send many small deltas, mouse wheels a few big ones (about 100 a notch):
      // cap each step so a notch is a gentle ~20%.
      const dy = Math.max(-50, Math.min(50, e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY));
      g.k = clamp(z * g.k * Math.exp(-dy / 250)) / z;
      if (!raf) raf = requestAnimationFrame(draw);
      clearTimeout(wheelTimer);
      wheelTimer = setTimeout(finish, 160);
    };

    sc.addEventListener('touchstart', onStart, { passive: true });
    sc.addEventListener('touchmove', onMove, { passive: false });
    sc.addEventListener('touchend', onEnd, { passive: false });
    sc.addEventListener('touchcancel', onEnd);
    sc.addEventListener('wheel', onWheel, { passive: false });
    sc.addEventListener('gesturestart', stop);
    sc.addEventListener('gesturechange', stop);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(wheelTimer);
      sc.removeEventListener('touchstart', onStart);
      sc.removeEventListener('touchmove', onMove);
      sc.removeEventListener('touchend', onEnd);
      sc.removeEventListener('touchcancel', onEnd);
      sc.removeEventListener('wheel', onWheel);
      sc.removeEventListener('gesturestart', stop);
      sc.removeEventListener('gesturechange', stop);
    };
  }, [enabled, scroller, content, commit, zoomTo, clamp, min, max, zoomRef]);

  return { zoomTo };
}
