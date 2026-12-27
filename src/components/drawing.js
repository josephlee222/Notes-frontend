// A drawing as the strokes it is made of, and how they get on a canvas (DrawingDialog.jsx).
//   { color, size, eraser, points: [[x, y], ...], within: [width, height] }   within: the paper that was in view
//   { clear: true }   everything before it is gone (so that it can be undone like a stroke)
// Measures are those of the paper: CSS pixels, as long as all of the drawing fits on the screen at that size.

const PAPER = '#ffffff';
const MAX_EDGE = 4096; // pixels: more than that and iPhones draw nothing
const MARGIN = 16;

/** The strokes that are to be seen: those since it was last cleared. */
export const visible = (items) => items.slice(items.findLastIndex((s) => s.clear) + 1);

/** One stroke, smoothed: its points are what the curve bends to, halfway between them is where it goes through. */
export function paint(ctx, { color, size, eraser, points }) {
  ctx.strokeStyle = eraser ? PAPER : color;
  ctx.lineWidth = size;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (let i = 1; i < points.length - 1; i++) {
    const [[x, y], [nextX, nextY]] = [points[i], points[i + 1]];
    ctx.quadraticCurveTo(x, y, (x + nextX) / 2, (y + nextY) / 2);
  }
  const [x, y] = points[points.length - 1];
  ctx.lineTo(x + (points.length === 1 ? 0.1 : 0), y); // (a dot)
  ctx.stroke();
}

/** Paper with these strokes, `scale` pixels to one of its measures. */
export function paintAll(canvas, items, scale) {
  const ctx = canvas.getContext('2d');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  visible(items).forEach((s) => paint(ctx, s));
}

/** How far to the right and down the drawing goes. What was drawn past the edge was never seen and doesn't count. */
export function extent(items) {
  let right = 0;
  let bottom = 0;
  for (const { points, size, within } of visible(items)) {
    for (const [x, y] of points) {
      right = Math.max(right, Math.min(x + size / 2, within[0]));
      bottom = Math.max(bottom, Math.min(y + size / 2, within[1]));
    }
  }
  return [right, bottom];
}

/** How big the paper is shown in a view of this size: as it is, or smaller when it was turned and not all would show. */
export function fit(items, width, height) {
  const [right, bottom] = extent(items);
  return Math.min(1, width / (right || 1), height / (bottom || 1));
}

/** The drawing as a PNG file's content: what is on the screen, without the empty paper around one that is shown smaller. */
export function toPng(items, width, height, density) {
  const size = fit(items, width, height) < 1 ? extent(items).map((end) => end + MARGIN) : [width, height];
  const scale = Math.min(density, MAX_EDGE / Math.max(...size));
  const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(size[0] * scale), height: Math.round(size[1] * scale) });
  paintAll(canvas, items, scale);
  return new Promise((done) => canvas.toBlob(done, 'image/png'));
}
