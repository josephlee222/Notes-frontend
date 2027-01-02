// The names of the dots on the map: how they are shortened, and which of them there is room for.
import { nodeRadius, textWidth } from '../../graph';

/** A title that fits beside others: at most `max` Latin letters wide. */
export function shortName(title, max) {
  if (textWidth(title) <= max) return title;
  let cut = title.slice(0, max - 1);
  while (textWidth(cut) > max - 1) cut = cut.slice(0, -1);
  return `${cut}…`;
}

/** Half of a name's width on screen, at this font size. (Times what its letters are wider than Roboto's.) */
export const halfWidth = (name, fontSize) => textWidth(name) * fontSize * 0.283;

/** Where a name goes, from the middle of a dot that is r across half way: [x, y, text-anchor]. */
export const OFFSET = {
  below: (r, fontSize) => [0, r + fontSize + 2, 'middle'],
  above: (r) => [0, -r - 6, 'middle'],
  right: (r, fontSize) => [r + 6, fontSize * 0.35, 'start'],
  left: (r, fontSize) => [-r - 6, fontSize * 0.35, 'end'],
};

// Does a line segment [x1, y1, x2, y2] cross a box {l, r, t, b}?
function segmentHitsBox([x1, y1, x2, y2], { l, r, t, b }) {
  let t0 = 0;
  let t1 = 1;
  const dx = x2 - x1;
  const dy = y2 - y1;
  for (const [p, q] of [[-dx, x1 - l], [dx, r - x1], [-dy, y1 - t], [dy, b - y1]]) {
    if (p === 0) {
      if (q < 0) return false;
    } else {
      const u = q / p;
      if (p < 0) t0 = Math.max(t0, u);
      else t1 = Math.min(t1, u);
      if (t0 > t1) return false;
    }
  }
  return true;
}

/**
 * Which names to draw, and on which side of the dot: the selected note and its neighbours (`near`) first, then busier
 * notes. A name goes under its dot, or above it when a link line would run through it there. One that would overlap
 * a name already placed is left out; zooming in brings it back.
 * at(id): the dot's place on the map. view: { x, y, k }. width: of the drawing area on wide screens, where names may
 * also stand beside a dot, or 0. wider: than Roboto, of the font's letters. Returns a Map of id -> 'below', 'above', 'right' or 'left'.
 */
export function placeNames({ nodes, edges, at, view, names, fontSize, wider = 1, width, selected, near }) {
  const sides = new Map();
  const many = nodes.length > 24 && view.k < 0.9;
  const rank = (n) => (n.id === selected ? 1e6 : near?.has(n.id) ? 1e5 : 0) + n.degree;
  const boxes = [];
  const onScreen = (id) => {
    const p = at(id);
    return [p.x * view.k + view.x, p.y * view.k + view.y];
  };
  const segments = edges.map((e) => [...onScreen(e.s), ...onScreen(e.t)]);
  const crossed = (box) => segments.some((s) => segmentHitsBox(s, box));
  const free = (box) => !boxes.some((o) => box.l < o.r && o.l < box.r && box.t < o.b && o.t < box.b);
  for (const n of [...nodes].sort((a, b) => rank(b) - rank(a))) {
    if (many && n.id !== selected && !near?.has(n.id) && n.degree < 3) continue;
    const [cx, cy] = onScreen(n.id);
    const r = nodeRadius(n.degree) * Math.max(1, view.k);
    const half = halfWidth(names.get(n.id), fontSize * wider) + 3;
    const beside = { t: cy - fontSize / 2 - 3, b: cy + fontSize / 2 + 3 };
    const below = { l: cx - half, r: cx + half, t: cy + r + 2, b: cy + r + fontSize + 6 };
    const above = { l: cx - half, r: cx + half, t: cy - r - fontSize - 8, b: cy - r - 2 };
    const right = { l: cx + r + 4, r: cx + r + 4 + half * 2, ...beside };
    const left = { l: cx - r - 4 - half * 2, r: cx - r - 4, ...beside };
    let side = null;
    if (free(below) && !crossed(below)) side = 'below';
    else if (free(above) && !crossed(above)) side = 'above';
    // Beside the dot only on wide screens, where the layout leaves room at the sides.
    else if (width && free(right) && !crossed(right) && right.r < width - 72) side = 'right';
    else if (width && free(left) && !crossed(left) && left.l > 8) side = 'left';
    else if (free(below) || n.id === selected) side = 'below';
    if (!side) continue;
    boxes.push({ below, above, right, left }[side]);
    sides.set(n.id, side);
  }
  return sides;
}
