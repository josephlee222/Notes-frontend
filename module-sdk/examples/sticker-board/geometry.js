// Places on the board and on the screen. The board has no edges: it is as wide as what is put on it. A view of it is
// { x, y, zoom }: the point of the board in the middle of the screen, and how many pixels one step of the board is. A thing on the
// board has its middle at x, y, is turned by `turn` degrees and `size` times as big as it is by nature.
export const ZOOM = { least: 0.12, most: 4 };
/** All of a very wide board is still seen, from further than people go by themselves. */
const FURTHEST = 0.005;
/** No thing goes further out than this. */
export const FAR = 20_000;

export const clamp = (n, least, most) => Math.min(most, Math.max(least, n));
const RAD = Math.PI / 180;

/** Turn a point around 0, 0. */
export function turned({ x, y }, degrees) {
  const cos = Math.cos(degrees * RAD);
  const sin = Math.sin(degrees * RAD);
  return { x: x * cos - y * sin, y: x * sin + y * cos };
}
/** Degrees as -180 to 180. */
export const plain = (degrees) => ((((degrees + 180) % 360) + 360) % 360) - 180;

/** What a thing is, apart from where it is and how it lies there. */
export function apart(item) {
  const rest = { ...item };
  for (const name of ['x', 'y', 'turn', 'size', 'z']) delete rest[name];
  return rest;
}

export const toScreen = (view, screen, p) => ({ x: (p.x - view.x) * view.zoom + screen.width / 2, y: (p.y - view.y) * view.zoom + screen.height / 2 });
export const toBoard = (view, screen, p) => ({ x: (p.x - screen.width / 2) / view.zoom + view.x, y: (p.y - screen.height / 2) / view.zoom + view.y });

/** The upright box around a thing: { left, top, right, bottom }. box: how big it is by nature, { w, h }. */
export function boundsOf(item, box) {
  const cos = Math.abs(Math.cos(item.turn * RAD));
  const sin = Math.abs(Math.sin(item.turn * RAD));
  const w = (box.w * item.size) / 2;
  const h = (box.h * item.size) / 2;
  const wide = w * cos + h * sin;
  const tall = w * sin + h * cos;
  return { left: item.x - wide, top: item.y - tall, right: item.x + wide, bottom: item.y + tall };
}
/** One box around them all, or null without any. */
export function around(boxes) {
  if (!boxes.length) return null;
  return {
    left: Math.min(...boxes.map((b) => b.left)),
    top: Math.min(...boxes.map((b) => b.top)),
    right: Math.max(...boxes.map((b) => b.right)),
    bottom: Math.max(...boxes.map((b) => b.bottom)),
  };
}
export const overlap = (a, b) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));

/** The view that shows all of `bounds`. room: what the screen has free of it on each side, { top, right, bottom, left } in pixels. */
export function fit(bounds, screen, room, most = 1) {
  if (!bounds) return { x: 0, y: 0, zoom: Math.min(1, most) };
  const width = Math.max(40, screen.width - room.left - room.right);
  const height = Math.max(40, screen.height - room.top - room.bottom);
  const zoom = clamp(Math.min(width / Math.max(1, bounds.right - bounds.left), height / Math.max(1, bounds.bottom - bounds.top)), FURTHEST, most);
  return {
    x: (bounds.left + bounds.right) / 2 + (room.right - room.left) / 2 / zoom,
    y: (bounds.top + bounds.bottom) / 2 + (room.bottom - room.top) / 2 / zoom,
    zoom,
  };
}

/** The same view `by` times closer, with what is at this point of the screen staying there. */
export function zoomed(view, screen, at, by) {
  const zoom = clamp(view.zoom * by, Math.min(view.zoom, ZOOM.least), ZOOM.most);
  const fixed = toBoard(view, screen, at);
  return { zoom, x: fixed.x - (at.x - screen.width / 2) / zoom, y: fixed.y - (at.y - screen.height / 2) / zoom };
}

/** The view when two fingers went from a and b to now a and b: what was under them still is. */
export function pinched(view, screen, from, to) {
  const middle = (pair) => ({ x: (pair[0].x + pair[1].x) / 2, y: (pair[0].y + pair[1].y) / 2 });
  const apart = (pair) => Math.max(10, Math.hypot(pair[0].x - pair[1].x, pair[0].y - pair[1].y));
  const was = middle(from);
  const now = middle(to);
  const next = zoomed(view, screen, was, apart(to) / apart(from));
  return { ...next, x: next.x - (now.x - was.x) / next.zoom, y: next.y - (now.y - was.y) / next.zoom };
}

/** Keep at least a bit of what is on the board in sight, so that nobody gets lost. */
export function held(view, screen, bounds) {
  const box = bounds || { left: 0, top: 0, right: 0, bottom: 0 };
  const wide = screen.width / view.zoom / 2;
  const tall = screen.height / view.zoom / 2;
  return { ...view, x: clamp(view.x, box.left - wide * 0.9, box.right + wide * 0.9), y: clamp(view.y, box.top - tall * 0.9, box.bottom + tall * 0.9) };
}

export const SIZE = { least: 0.15, most: 10 };
/** A thing after two points of it were pulled from `from` to `to` (both on the board): moved, turned and made bigger. */
export function pulled(item, from, to) {
  const was = { x: from[1].x - from[0].x, y: from[1].y - from[0].y };
  const now = { x: to[1].x - to[0].x, y: to[1].y - to[0].y };
  const size = clamp((item.size * Math.max(1, Math.hypot(now.x, now.y))) / Math.max(1, Math.hypot(was.x, was.y)), SIZE.least, SIZE.most);
  const by = (Math.atan2(now.y, now.x) - Math.atan2(was.y, was.x)) / RAD;
  const middle = (pair) => ({ x: (pair[0].x + pair[1].x) / 2, y: (pair[0].y + pair[1].y) / 2 });
  const start = middle(from);
  const end = middle(to);
  const arm = turned({ x: item.x - start.x, y: item.y - start.y }, by);
  const grown = size / item.size;
  return { ...item, size, turn: plain(item.turn + by), x: end.x + arm.x * grown, y: end.y + arm.y * grown };
}

/** Upright, lying and the like hold a thing a little while it is being turned. */
export function settled(turn, near = 4) {
  const whole = Math.round(turn / 45) * 45;
  return Math.abs(turn - whole) <= near ? plain(whole) : turn;
}

/**
 * Where a new thing of this size goes: near `middle`, on the first place that isn't taken, going around in a widening spiral;
 * where the least is covered when every place in sight is taken. taken: the boxes of what is there.
 */
export function freePlace(middle, box, taken, reach) {
  let best = null;
  for (let i = 0; i < 90; i++) {
    const far = 26 * Math.sqrt(i);
    const angle = i * 2.4;
    const x = middle.x + Math.cos(angle) * far * 1.6;
    const y = middle.y + Math.sin(angle) * far * 1.6;
    if (Math.abs(x - middle.x) > reach.x || Math.abs(y - middle.y) > reach.y) continue;
    const mine = { left: x - box.w / 2, right: x + box.w / 2, top: y - box.h / 2, bottom: y + box.h / 2 };
    const covered = taken.reduce((sum, b) => sum + overlap(mine, b), 0) / (box.w * box.h);
    if (covered < 0.04) return { x, y };
    const cost = covered + far / 4000;
    if (!best || cost < best.cost) best = { x, y, cost };
  }
  return best ? { x: best.x, y: best.y } : { ...middle };
}
