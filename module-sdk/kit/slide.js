// Things slide from where they were to where they are after a drawing: cards that were dragged to another list, rows in a new order. Its own import, notes-kit/slide:
//   const before = measure(cards, lists);
//   draw();
//   slide(cards, before);
import { el } from './elements.js';
import { animate, DUR, enter, leave } from './motion.js';

const MOST = 60; // things that slide at once; past that a jump is quieter
const inView = (r) => r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth;

/** Where things are before a drawing. nodes: what may move; lists: what holds them and may get taller or shorter.
 *  landed: what sortable's onDrop got, as everything is still drawn where it made room then. */
export function measure(nodes, lists = [], landed) {
  const at = new Map();
  for (const n of nodes) at.set(n, { rect: landed?.was.get(n) || n.getBoundingClientRect(), list: n.parentNode });
  const heights = [...lists].map((l) => [l, Math.max(0, landed?.was.get(l)?.height ?? l.offsetHeight)]); // (less than nothing for one that only had what was lifted)
  return { at, heights, landed };
}

/**
 * Slide `nodes` (what is there now) from where they were. New ones fade in, ones that are gone fade out, and ones that
 * changed lists fly over the page (their own list would cut them off). landed: the node that was let go, which comes
 * from where it was dropped. flying: false for a row of things that only go sideways.
 */
export function slide(nodes, { at, heights, landed: drop }, { landed, flying = true } = {}) {
  const moves = [];
  const here = [...nodes];
  for (const node of here) {
    const was = node === landed ? { rect: drop.rect, list: node.parentNode } : at.get(node);
    const rect = node.getBoundingClientRect();
    if (!was) {
      if (inView(rect)) moves.push(() => enter(node));
      continue;
    }
    const flies = flying && (node === landed || was.list !== node.parentNode);
    // In the same list, things only go up and down by themselves; sideways the list takes them along.
    const x = flies || !flying ? was.rect.left - rect.left : 0;
    const y = flying ? was.rect.top - rect.top : 0;
    if ((Math.abs(x) < 1 && Math.abs(y) < 1) || !(inView(rect) || inView(was.rect))) continue;
    if (flies) moves.push(() => fly(node, was.rect, rect));
    else moves.push(() => animate(node, [{ transform: `translate(${x}px, ${y}px)` }, { transform: 'none' }]));
  }
  if (flying) {
    const stretched = heights.map(([l, was]) => [l, was, l.offsetHeight]).filter(([, was, now]) => now && Math.abs(was - now) > 1);
    const gone = [...at].filter(([n, was]) => !n.isConnected && inView(was.rect) && was.rect.width);
    if (gone.length <= 12) gone.forEach(([n, was]) => vanish(n, was.rect));
    // (Along with what is in them, or the last ones would be cut off on their way.)
    if (moves.length <= MOST) stretched.forEach(([l, was, now]) => animate(l, [{ height: `${was}px` }, { height: `${now}px` }]));
  }
  if (moves.length <= MOST) moves.forEach((go) => go());
}

/** A copy of something over the page, for as long as an animation runs. */
function above(node, rect, frames, duration) {
  const copy = node.cloneNode(true);
  copy.classList.remove('placeholder');
  copy.style.opacity = '';
  copy.style.height = '100%';
  const holder = el('div', { class: 'flying', style: { position: 'fixed', 'z-index': 9, 'pointer-events': 'none', left: `${rect.left}px`, top: `${rect.top}px`, width: `${rect.width}px`, height: `${rect.height}px` } }, copy);
  document.body.append(holder);
  return leave(holder, { frames, duration });
}
function fly(node, from, to) {
  if (!to.width) return;
  // (Not `visibility`: that would take its focus away.)
  node.style.opacity = '0';
  above(node, to, [{ transform: `translate(${from.left - to.left}px, ${from.top - to.top}px)` }, { transform: 'none' }], DUR.medium1).then(() => (node.style.opacity = ''));
}
const vanish = (node, rect) => above(node, rect, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(0.94)' }], 160);
