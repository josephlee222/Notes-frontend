// The sums of the picture viewer, without a page. A view is { x, y, k }: how far the picture's middle is from the middle of
// the screen (px), and how many times it is as large as when all of it fits. Points count from the middle of the screen too.

export const between = (lo, n, hi) => Math.min(hi, Math.max(lo, n));

/** The size of a whole picture on a screen of W x H, no larger than its own pixels; s: px on the screen for each of those.
 *  size: [w, h(, 1)] as imageSize() gives it. With the third item it has more pixels than that, so it fills the screen. */
export function fitted([w, h, more], W, H) {
  const s = Math.min(W / w, H / h, more ? Infinity : 1);
  return { w: Math.round(w * s), h: Math.round(h * s), s };
}

/** The largest zoom: 4 times, or two pixels of the screen for each of the picture's. */
export const maxZoom = ({ s }, dpr = 1) => Math.max(4, 2 / (s * dpr));

/** What a double tap zooms to: no more dark beside it (a long screenshot gets as wide as the screen), but not blurred for
 *  that, and at least twice. */
export const tapZoom = ({ w, h, s }, W, H, max) => between(2, Math.min(Math.max(W / w, H / h), 1 / s), max);

/** How many times larger one step of a wheel makes it. Browsers tell a pinch on a trackpad as Ctrl + wheel, in many small steps
 *  of 100 * ln(how much wider the fingers are): it stays under them. A mouse wheel comes in few large ones. */
export const wheeled = (dy, ctrl) => Math.exp(ctrl && Math.abs(dy) < 40 ? -dy / 100 : -between(-50, dy, 50) / 250);

/** The view at zoom k in which what was at point p is at point q. */
export const zoomAt = (view, k, p, q = p) => ({ k, x: q.x - ((p.x - view.x) * k) / view.k, y: q.y - ((p.y - view.y) * k) / view.k });

/** How far a picture at zoom k can move from the middle: to its edge, and not at all in a direction in which it fits. */
export const room = ({ w, h }, k, W, H) => ({ x: Math.max(0, (w * k - W) / 2), y: Math.max(0, (h * k - H) / 2) });

/** The nearest view with no dark that needn't be there. */
export function kept(view, fit, W, H) {
  const { x, y } = room(fit, view.k, W, H);
  return { k: view.k, x: between(-x, view.x, x), y: between(-y, view.y, y) };
}

/** How far something gives that is pulled `d` past its end, ever harder. */
export const give = (d, size) => (1 - 1 / ((Math.abs(d) * 0.5) / size + 1)) * size * Math.sign(d);
/** The same for a zoom past its ends. */
export const giveZoom = (k, max) => (k < 1 ? k ** 0.6 : k > max ? max * (k / max) ** 0.15 : k);

/** kept(), but a finger that pulls on gets a little more. */
export function pulled(view, fit, W, H) {
  const end = kept(view, fit, W, H);
  return { k: view.k, x: end.x + give(view.x - end.x, W), y: end.y + give(view.y - end.y, H) };
}

/** Where a swipe that is let go at `d` (px from its beginning) with speed v (px/ms) leads: 1 the next, -1 the one before, 0 back. */
export function turn(d, v, W) {
  if (Math.abs(v) > 0.25) return Math.sign(v) === Math.sign(d) ? -Math.sign(d) : 0;
  return Math.abs(d) > W * 0.4 ? -Math.sign(d) : 0;
}
