import { Component } from 'react';
import { canAnimate, scrollerOf, transitionActive } from './transitions';
import { DUR, EASE } from './tokens';

/**
 * Cards that glide to their new places when a note is added, removed, pinned or edited, whoever changed it. What takes
 * part carries data-glide={key} (Masonry puts it on every card). A card that was there before and still is only moves,
 * a new one fades in, one that is gone fades out where it was. The page itself changes at once and the way there is
 * played on top of it (as in flip.js), so the list always is what it shows, however quickly changes follow each other,
 * and what is around it (the message at the bottom, the + button, a note beside it) has no part in it.
 */
const NEAR = 300; // how far off the screen (px) a card may be and still glide; to and from further away it fades

const moving = new Map(); // element -> its animation
const move = (el, frames, options) => {
  const a = el.animate(frames, options);
  moving.set(el, a);
  a.finished.catch(() => {}).finally(() => moving.get(el) === a && moving.delete(el));
};

const partsOf = (box) => [...box.querySelectorAll('[data-glide]')].map((el) => ({ el, key: el.dataset.glide, r: el.getBoundingClientRect() }));
const topOf = (scroller) => (scroller === document.scrollingElement ? 0 : scroller.getBoundingClientRect().top);
const near = (r) => r.bottom > -NEAR && r.top < innerHeight + NEAR;
// Swiped off the list: there is nothing left to see of it.
const swiped = (el) => el.querySelector('[data-vt-role]')?.style.opacity === '0';

function look(box) {
  const scroller = scrollerOf(box);
  const top = topOf(scroller);
  const all = partsOf(box);
  const place = box.querySelector('[data-masonry-index]');
  return {
    scroller,
    padding: place && getComputedStyle(place).padding, // of the box around a card
    seen: new Map(all.filter((p) => near(p.r)).map((p) => [p.key, { ...p, column: p.el.parentElement, swiped: swiped(p.el) }])),
    above: all.filter((p) => p.r.bottom <= top).sort((a, b) => b.r.bottom - a.r.bottom).slice(0, 5),
  };
}

// Scrolls without the browser's own correction of the same thing: it comes later, when the page is drawn, and not in
// every browser.
function scrollBy(scroller, by) {
  scroller.style.overflowAnchor = 'none';
  requestAnimationFrame(() => requestAnimationFrame(() => (scroller.style.overflowAnchor = '')));
  const was = scroller.scrollTop;
  if (by) scroller.scrollTop = was + by;
  return scroller.scrollTop - was;
}

// The cards just above the screen say how far everything up there moved. (Most of them: one may have been moved itself.)
function shiftAbove(above, now) {
  const by = above.filter((p) => now.has(p.key)).map((p) => now.get(p.key).r.top - p.r.top);
  return by.sort((a, b) => a - b)[by.length >> 1] || 0;
}

// A card that has left the page is put back for a moment, where it was, to fade out.
function fadeOut(box, { el, r, column }, padding) {
  const b = box.getBoundingClientRect();
  if (el.dataset.masonryIndex) el.style.padding = padding;
  Object.assign(el.style, { position: 'absolute', zIndex: -1, margin: 0, pointerEvents: 'none', left: `${r.left - b.left}px`, top: `${r.top - b.top}px`, width: `${r.width}px`, height: `${r.height}px` });
  el.inert = true;
  for (const a of ['data-glide', 'data-masonry-index']) el.removeAttribute(a);
  el.querySelector('[data-vt-note]')?.removeAttribute('data-vt-note');
  (box.contains(column) ? column : box).append(el);
  el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: DUR.short3, easing: EASE.linear, fill: 'forwards' }).finished.catch(() => {}).finally(() => el.remove());
}

function play(box, { scroller, padding, seen, above }) {
  for (const a of moving.values()) a.cancel(); // (where they were on their way is in `seen`)
  const now = new Map(partsOf(box).map((p) => [p.key, p]));
  const scrolled = scrollBy(scroller, shiftAbove(above, now));
  if (!canAnimate() || transitionActive()) return;
  for (const { el, key, r } of now.values()) {
    const was = seen.get(key);
    const top = r.top - scrolled;
    const isNear = near({ top, bottom: r.bottom - scrolled });
    if (!was || was.swiped) {
      if (isNear) el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: DUR.short4, delay: DUR.short1, easing: EASE.linear, fill: 'backwards' });
      continue;
    }
    const [dx, dy] = [was.r.left - r.left, was.r.top - top];
    if (!dx && !dy) continue;
    const from = `translate(${dx}px, ${dy}px)`;
    if (isNear) move(el, [{ transform: from }, { transform: 'none' }], { duration: DUR.medium2, easing: EASE.emphasized });
    else move(el, [{ transform: from, opacity: 1 }, { transform: from, opacity: 0 }], { duration: DUR.short3, easing: EASE.linear });
  }
  for (const p of seen.values()) if (!now.has(p.key) && !p.swiped) fadeOut(box, p, padding);
}

// Whether every card stays where it is. (Pins and reminders put them under other headings, even in the same order.)
const PLACE = ['id', 'pinned', 'reminder_at'];
const sameCards = (a, b) => a === b || (a.length === b.length && a.every((n, i) => PLACE.every((k) => n[k] === b[i][k])));

// The first card on the screen, and where it is. (first: by its place in the list, else the first one there is.)
function firstShowing(box, byIndex) {
  const scroller = scrollerOf(box);
  const top = topOf(scroller);
  const showing = partsOf(box).filter((p) => p.r.bottom > top && p.r.top < innerHeight && p.el.dataset.masonryIndex);
  if (byIndex) showing.sort((a, b) => a.el.dataset.masonryIndex - b.el.dataset.masonryIndex);
  return showing[0] && scroller.scrollTop ? { first: showing[0] } : null;
}
function putBack(box, first) {
  const now = box.querySelector(`[data-glide="${CSS.escape(first.key)}"]`);
  if (now) scrollBy(scrollerOf(box), now.getBoundingClientRect().top - first.r.top);
}

let leaving = null; // while one list takes the place of another: { scope, first } of the one that goes

/** (The cards that fade out are behind the others, but not behind the page.) */
export const GLIDE_BOX = { position: 'relative', isolation: 'isolate' };

/**
 * Put it beside the cards; it draws nothing. (A component, as only those hear of a change before it is on the page.)
 *   box     a ref to the element around the cards, which has GLIDE_BOX as its style
 *   items   the notes in the order they show
 *   scope   what the list is of: the label, the search. Another one is another list: no gliding
 *   columns how many there are. With another number (a wider window, the Labels panel) the first card on the screen stays
 *           where it is, and nothing glides
 *   from    the first card that is drawn, see useProgressiveCount: as more are drawn above, the screen stays put
 *   paused  a flag (`current`): the list is hidden and has nothing to play
 */
export class Glide extends Component {
  getSnapshotBeforeUpdate(prev) {
    const { box, items, scope, columns, from, paused } = this.props;
    if (!box.current || paused?.current || scope !== prev.scope) return null;
    const recolumned = columns !== prev.columns;
    if (!recolumned && !sameCards(prev.items, items)) return look(box.current);
    if (!recolumned && from === prev.from) return null;
    return firstShowing(box.current, recolumned);
  }

  componentDidUpdate(_prev, _state, was) {
    const box = this.props.box.current;
    if (was?.first) putBack(box, was.first);
    else if (was) play(box, was);
  }

  // Turning a phone builds the list anew, as the rail comes or goes: the new one starts where this one was.
  componentWillUnmount() {
    const { box, scope, paused } = this.props;
    if (!box.current || paused?.current) return;
    leaving = { scope, ...firstShowing(box.current, true) };
    queueMicrotask(() => (leaving = null));
  }

  componentDidMount() {
    const was = leaving;
    if (was?.first && was.scope === this.props.scope) queueMicrotask(() => putBack(this.props.box.current, was.first)); // (the ref comes after this)
  }

  render() {
    return null;
  }
}
