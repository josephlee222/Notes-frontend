// Where something goes that is dragged over the canvas or the outline. Only numbers in here, so that it can be tested, and is quick: it runs with every movement.
//
// A box: { name, rect, inner?, flow?, kids? }   rect: { x, y, w, h } on the page; inner: the room for its parts, when it holds some; flow: 'down' (under each other) or
//                                              'across' (beside each other, and on further lines below); kids: the boxes of its parts, in their order
//                                              labels: of tabs those of all of them, [{ name, rect }]; the one that shows is the only kid then
// What is found: { inside, at, line, into, same, pane }
//   inside  the name of the part it goes into (null: the screen), at: its place there, as putPart() and movePart() of model/project.js take them (none: the end)
//   line    the thin room where it goes, { x, y, w, h } with w or h 0; into: a box that has no parts yet takes it: { x, y, w, h }
//   same    it is there already
//   pane    the name of a tab, over whose label it is
import { canHold } from '../model/catalogue.js';

const EDGE = 10; // px at the end of a part that holds others, where one is beside it and not in it
const OUT = 6; // px that the line is away from the first and the last one
const NEAR = 24; // px beside tabs, where a tab still goes between theirs

const right = (r) => r.x + r.w;
const bottom = (r) => r.y + r.h;
const has = (r, { x, y }, slack = 0) => x >= r.x - slack && x <= right(r) + slack && y >= r.y - slack && y <= bottom(r) + slack;
const between = (v, low, high) => Math.min(Math.max(v, low), Math.max(low, high));

/** root: the box of the screen, { name: null, rect, inner, kids }. moving: the name of the part that is dragged, if it is one that is there: it can't go into itself; type: its kind. */
export function dropAt(root, point, moving = null, type = null) {
  let box = root;
  for (;;) {
    const own = (box.kids || []).find((k) => k.labels && canHold(k.type, type) && has(k.rect, point, NEAR));
    if (own) return placeIn({ name: own.name, inner: own.rect, flow: 'across', kids: own.labels }, point, moving);
    const kid = (box.kids || []).find((k) => has(k.rect, point));
    if (!kid?.inner || kid.name === moving || onEdge(kid.rect, box.flow, point)) return placeIn(box, point, moving);
    box = kid;
    if (!kid.labels) continue;
    // (In tabs there is only the one that shows, and the labels.)
    const over = kid.labels.find(({ rect }) => rect.w && has(rect, point));
    [box] = kid.kids;
    if (over) return { inside: over.name, at: undefined, line: null, into: over.rect, same: moving != null && box.name === over.name && box.kids.at(-1)?.name === moving, pane: over.name };
  }
}
function onEdge(r, flow, { x, y }) {
  const [at, from, size] = flow === 'across' ? [x, r.x, r.w] : [y, r.y, r.h];
  const edge = Math.min(EDGE, size * 0.25);
  return at < from + edge || at > from + size - edge;
}
/** The kids as they stand on lines: what overlaps by more than half of the smaller one is on the same. */
export function linesOf(kids) {
  const lines = [];
  for (const [index, { rect }] of kids.entries()) {
    const line = lines.at(-1);
    const shared = line && Math.min(line.bottom, bottom(rect)) - Math.max(line.top, rect.y);
    if (line && shared > Math.min(line.bottom - line.top, rect.h) / 2 && rect.x >= line.kids.at(-1).rect.x) {
      line.kids.push({ rect, index });
      line.top = Math.min(line.top, rect.y);
      line.bottom = Math.max(line.bottom, bottom(rect));
    } else lines.push({ top: rect.y, bottom: bottom(rect), kids: [{ rect, index }] });
  }
  return lines;
}
function placeIn(box, point, moving) {
  const { name: inside, inner, kids = [] } = box;
  if (!kids.length) return { inside, at: 0, line: null, into: box.name === null ? inner : box.rect, same: false };
  const { at, line } = box.flow === 'across' ? beside(kids, inner, point) : under(kids, inner, point);
  const was = moving == null ? -1 : kids.findIndex((k) => k.name === moving);
  return { inside, at, line, into: null, same: was >= 0 && (at === was || at === was + 1) };
}
function under(kids, inner, { y }) {
  const next = kids.findIndex(({ rect }) => y < rect.y + rect.h / 2);
  const at = next < 0 ? kids.length : next;
  const [a, b] = [kids[at - 1]?.rect, kids[at]?.rect];
  const middle = a && b ? (bottom(a) + b.y) / 2 : b ? b.y - OUT : bottom(a) + OUT;
  return { at, line: { x: inner.x, y: middle, w: inner.w, h: 0 } };
}
function beside(kids, inner, { x, y }) {
  const lines = linesOf(kids);
  const line = lines.find((l, i) => !lines[i + 1] || y < (l.bottom + lines[i + 1].top) / 2);
  const next = line.kids.findIndex(({ rect }) => x < rect.x + rect.w / 2);
  const last = line.kids.at(-1);
  const at = next < 0 ? last.index + 1 : line.kids[next].index;
  const [a, b] = next < 0 ? [last.rect] : [line.kids[next - 1]?.rect, line.kids[next].rect];
  const middle = a && b ? (right(a) + b.x) / 2 : b ? b.x - OUT : right(a) + OUT;
  return { at, line: { x: between(middle, inner.x - OUT, right(inner) + OUT), y: line.top, w: 0, h: line.bottom - line.top } };
}

/**
 * The same for the outline. rows, from above: { name, depth, y, h, holds, open, inside, index, count, last } with open: whether its parts show under it, count: how many it has,
 * last: whether it is the last one where it is. left: where a row of depth 0 begins, step: how much further in each next one is. Gives { inside, at, row, where: 'before' | 'after' | 'in', depth }.
 */
export function dropInRows(rows, { x, y }, { left = 0, step = 16, moving = null } = {}) {
  if (!rows.length) return { inside: null, at: 0, row: null, where: 'in', depth: 0, same: false };
  const at = rows.findIndex((r) => y < r.y + r.h);
  let row = rows[at < 0 ? rows.length - 1 : at];
  const share = at < 0 ? 1 : (y - row.y) / row.h;
  const done = (found) => ({ ...found, same: moving != null && rows.some((r) => r.name === moving && r.inside === found.inside && (found.at === r.index || found.at === r.index + 1)) });
  // (Not into itself, nor into what is in it: then it stays where it is.)
  for (let one = row; one; one = rows.find((r) => r.name === one.inside)) if (one.name === moving) return done({ inside: one.inside, at: one.index, row: one.name, where: 'before', depth: one.depth });
  if (row.holds) {
    const showsParts = row.open && row.count > 0;
    if (share >= 0.25 && (share <= 0.75 || showsParts)) return done(showsParts ? { inside: row.name, at: 0, row: row.name, where: 'after', depth: row.depth + 1 } : { inside: row.name, at: row.count, row: row.name, where: 'in', depth: row.depth + 1 });
  }
  if (share < (row.holds ? 0.25 : 0.5)) return done({ inside: row.inside, at: row.index, row: row.name, where: 'before', depth: row.depth });
  // Under the last one of something: how far to the left says how far out it goes.
  const under = row.name;
  while (row.last && row.depth > 0 && x < left + row.depth * step) row = rows.find((r) => r.name === row.inside) || row;
  return done({ inside: row.inside, at: row.index + 1, row: under, where: 'after', depth: row.depth });
}
