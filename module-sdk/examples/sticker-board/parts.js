// A thing's picture is said once, as a list of parts from the lowest to the topmost, and shown twice: as elements on the board, and
// painted on a canvas when the board is saved as a picture. A part is one of
//
//   { d, fill?, stroke?, width?, opacity? }                     an outline like the `d` of an SVG path. 'ink' is what can be read on the paper
//   { text, x, y, size, fill, edge? }                           one line of words, its middle at x and its foot at y; edge: white around it
//   { src, x, y, w, h, round?, photo? }                         a picture, its corners rounded
//   { emoji, x, y, w, h }                                       an emoji (emoji.js)
//
// in the thing's own steps, from its upper left corner.
import { el, svg } from 'notes-kit';
import { emojiCanvas } from './emoji.js';
import { WRITING } from './writing.js';

// The white around letters, as around stickers (art.js), and the soft line around that.
const EDGE = 5;
const RIM = 1.2;
const DOWN = 1.4;
const SHADE = '#1b1410';

const n = (v) => Math.round(v * 100) / 100;
/** A box with round corners, as a `d`. */
export function boxPath(x, y, w, h, r = 0) {
  const c = Math.min(r, w / 2, h / 2);
  if (!c) return `M${n(x)} ${n(y)}h${n(w)}v${n(h)}h${n(-w)}z`;
  const arc = (dx, dy) => `a${n(c)} ${n(c)} 0 0 1 ${n(dx)} ${n(dy)}`;
  return `M${n(x + c)} ${n(y)}h${n(w - 2 * c)}${arc(c, c)}v${n(h - 2 * c)}${arc(-c, c)}h${n(2 * c - w)}${arc(-c, -c)}v${n(2 * c - h)}${arc(c, -c)}z`;
}
/** The shadow under a sheet: a few faint copies of it, which is soft enough and costs nothing. */
export const shadowOf = (d) => [
  { d, fill: SHADE, opacity: 0.05, stroke: SHADE, width: 6, down: 3 },
  { d, fill: SHADE, opacity: 0.07, stroke: SHADE, width: 2.5, down: 2 },
];

// ---- As elements ---------------------------------------------------------------------------------------------------------

const colour = (c) => (c === 'ink' ? 'var(--ink)' : c || 'none');

function shape(part) {
  if (part.text !== undefined) {
    const props = { x: n(part.x), y: n(part.y), 'text-anchor': 'middle', 'font-size': part.size };
    const line = (more) => {
      const e = svg('text', { ...props, ...more }, part.text);
      e.style.fontFamily = WRITING.font;
      e.style.fontWeight = WRITING.weight;
      return e;
    };
    const around = (stroke, more) => line({ fill: stroke, stroke, 'stroke-linejoin': 'round', ...more });
    return part.edge ? [around(SHADE, { 'stroke-width': (EDGE + RIM) * 2, opacity: 0.16, transform: `translate(0 ${DOWN})` }), around('#fff', { 'stroke-width': EDGE * 2 }), line({ fill: part.fill })] : [line({ fill: part.fill })];
  }
  const e = svg('path', { d: part.d, opacity: part.opacity, 'stroke-width': part.stroke && part.width, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', transform: part.down && `translate(0 ${part.down})` });
  // (As styles, because an attribute can't have a var().)
  e.style.fill = colour(part.fill);
  e.style.stroke = colour(part.stroke);
  return [e];
}
/** The parts as elements, for a box of w by h. */
export function nodesOf(parts, { w, h }) {
  const out = [];
  let sheet = null;
  for (const part of parts) {
    if (part.src || part.emoji) {
      sheet = null;
      out.push(imageOf(part));
      continue;
    }
    if (!sheet) out.push((sheet = svg('svg', { viewBox: `0 0 ${n(w)} ${n(h)}`, width: n(w), height: n(h), 'aria-hidden': 'true' })));
    sheet.append(...shape(part));
  }
  return out;
}
function imageOf(part) {
  const node = part.emoji ? emojiCanvas(part.emoji) : el('img', { alt: '', draggable: false, decoding: part.photo ? 'async' : 'sync', crossorigin: part.photo && !part.src.startsWith('blob:') ? 'anonymous' : null });
  if (part.src) node.src = part.src;
  if (part.photo) node.className = 'picture';
  for (const [k, v] of Object.entries({ left: part.x, top: part.y, width: part.w, height: part.h })) node.style[k] = `${n(v)}px`;
  if (part.round) node.style.borderRadius = `${n(part.round)}px`;
  return node;
}

// ---- On a canvas ---------------------------------------------------------------------------------------------------------

/** ink: what can be read on the paper. pictures: Map of src -> what drawImage() takes. */
export function paint(ctx, parts, { ink, pictures }) {
  const real = (c) => (c === 'ink' ? ink : c);
  for (const part of parts) {
    ctx.save();
    ctx.globalAlpha *= part.opacity ?? 1;
    ctx.lineCap = ctx.lineJoin = 'round';
    if (part.text !== undefined) {
      ctx.font = `${WRITING.weight} ${part.size}px ${WRITING.font}`;
      ctx.textAlign = 'center';
      const around = (stroke, width, opacity, down) => {
        ctx.save();
        ctx.lineWidth = width * 2;
        ctx.strokeStyle = stroke;
        ctx.globalAlpha *= opacity;
        ctx.strokeText(part.text, part.x, part.y + down);
        ctx.restore();
      };
      if (part.edge) {
        around(SHADE, EDGE + RIM, 0.16, DOWN);
        around('#fff', EDGE, 1, 0);
      }
      ctx.fillStyle = part.fill;
      ctx.fillText(part.text, part.x, part.y);
    } else if (part.d) {
      ctx.translate(0, part.down || 0);
      const path = new Path2D(part.d);
      // (Fill and line together are one see-through layer, not two: as SVG draws them with `opacity`. The difference is only in
      // shadows, where nobody sees it.)
      if (part.fill) {
        ctx.fillStyle = real(part.fill);
        ctx.fill(path);
      }
      if (part.stroke) {
        ctx.strokeStyle = real(part.stroke);
        ctx.lineWidth = part.width;
        ctx.stroke(path);
      }
    } else {
      const picture = part.emoji ? emojiCanvas(part.emoji) : pictures.get(part.src);
      if (picture) {
        if (part.round) ctx.clip(new Path2D(boxPath(part.x, part.y, part.w, part.h, part.round)));
        const [w, h] = [picture.naturalWidth || picture.width, picture.naturalHeight || picture.height];
        // Cut to the box's shape, like object-fit: cover.
        const by = Math.max(part.w / w, part.h / h);
        const [sw, sh] = [part.w / by, part.h / by];
        ctx.drawImage(picture, (w - sw) / 2, (h - sh) / 2, sw, sh, part.x, part.y, part.w, part.h);
      }
    }
    ctx.restore();
  }
}
