// Where the parts are on the canvas: read from the page once after each change, and then only worked with as numbers (drop.js).
import { kindOf } from '../model/catalogue.js';

const FLOW = { row: 'across', grid: 'across' };

/** Elements by what this says of them: dataset.part is the name of a part, dataset.room of the one whose parts stand in it. Of a list only its first row counts: the others are copies. */
const byName = (root, what) => new Map([...root.querySelectorAll(`[data-${what}]`)].filter((node) => !node.closest('[data-copy]')).map((node) => [node.dataset[what], node]));
/** The elements of the parts by their names. */
export const elementsIn = (root) => byName(root, 'part');
/**
 * The boxes of a screen (see drop.js), { root, all: Map of name -> box, height }, in px from the corner of `layer`. Each box also has its type and, in `inside`, the name of what it is in.
 * Of tabs only the open one has a box, and `labels` says where the label of each is, [{ name, rect }]: with a width of 0 where it is out of sight.
 */
export function measure(screen, parts, layer) {
  const { left, top, height } = layer.getBoundingClientRect();
  const nodes = elementsIn(screen);
  const rooms = byName(screen, 'room');
  const labels = byName(screen, 'tab');
  const all = new Map();
  const rectOf = (node) => {
    const r = node.getBoundingClientRect();
    return { x: r.left - left, y: r.top - top, w: r.width, h: r.height };
  };
  const innerOf = (node) => {
    const r = rectOf(node);
    const { paddingTop, paddingRight, paddingBottom, paddingLeft } = getComputedStyle(node);
    const by = node.offsetWidth ? r.w / node.offsetWidth : 1; // (the canvas may be drawn smaller)
    const [a, b, c, d] = [paddingTop, paddingRight, paddingBottom, paddingLeft].map((v) => (parseFloat(v) || 0) * by);
    return { x: r.x + d, y: r.y + a, w: Math.max(r.w - b - d, 0), h: Math.max(r.h - a - c, 0) };
  };
  const labelsOf = ({ parts: own }) =>
    own.flatMap(({ name }) => {
      const label = labels.get(name);
      if (!label) return [];
      const [it, bar] = [rectOf(label), rectOf(label.parentElement)];
      const x = Math.min(Math.max(it.x, bar.x), bar.x + bar.w);
      return [{ name, rect: { ...it, x, w: Math.max(Math.min(it.x + it.w, bar.x + bar.w) - x, 0) } }];
    });
  const go = (list, inside) =>
    list.flatMap((part) => {
      const node = nodes.get(part.name);
      if (!node) return [];
      const box = { name: part.name, type: part.type, inside, rect: rectOf(node) };
      if (kindOf(part.type)?.holds) {
        box.inner = innerOf(rooms.get(part.name) || node);
        box.flow = FLOW[part.type] || 'down';
        box.kids = go(part.parts || [], part.name);
        if (kindOf(part.type).only) box.labels = labelsOf(part);
      }
      all.set(part.name, box);
      return [box];
    });
  const root = { name: null, rect: rectOf(screen), inner: rectOf(screen), flow: 'down' };
  root.kids = go(parts, null);
  return { root, all, height };
}
const THIN = 14; // px: what is thinner can be pressed a little beside it
/** The parts at a point, the innermost first. */
export function partsAt({ root }, { x, y }) {
  const path = [];
  const has = ({ x: l, y: t, w, h }) => {
    const [a, b] = [Math.max((THIN - w) / 2, 0), Math.max((THIN - h) / 2, 0)];
    return x >= l - a && x <= l + w + a && y >= t - b && y <= t + h + b;
  };
  for (let box = root; box; ) {
    const label = box.labels?.find(({ rect }) => rect.w && has(rect));
    if (label) {
      path.unshift(label.name);
      break;
    }
    box = (box.kids || []).findLast((k) => has(k.rect));
    if (box) path.unshift(box.name);
  }
  return path;
}
/** Where the label of a tab is. */
export const labelOf = ({ all }, name) => [...all.values()].flatMap(({ labels = [] }) => labels).find((label) => label.name === name)?.rect;
/** What has to be in view of a part: of a tab the labels, too. */
export function viewOf({ all }, name) {
  const box = all.get(name);
  const outer = all.get(box?.inside);
  return outer?.labels ? { ...box.rect, y: outer.rect.y, h: box.rect.y + box.rect.h - outer.rect.y } : box?.rect;
}
/**
 * How far each part came from where it was: [{ name, x, y }], without what only moved along with the part it is in. before, after: what measure() gave; a part that is new has no
 * x and y.
 */
export function movesOf(before, after) {
  const by = new Map();
  const moves = [];
  const go = (kids, [px, py]) => {
    for (const { name, rect, kids: inner } of kids) {
      const was = before.all.get(name)?.rect;
      const d = was ? [was.x - rect.x, was.y - rect.y] : [0, 0];
      by.set(name, d);
      const own = [d[0] - px, d[1] - py];
      if (!was) moves.push({ name });
      else if (Math.abs(own[0]) > 0.5 || Math.abs(own[1]) > 0.5) moves.push({ name, x: own[0], y: own[1] });
      // (What comes in with a new part is new with it.)
      if (inner && was) go(inner, d);
    }
  };
  go(after.root.kids, [0, 0]);
  return moves;
}
