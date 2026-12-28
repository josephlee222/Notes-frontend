// How a bar above the text of a page comes and goes while someone reads or writes there: the text stays where it is on the
// screen as far as the page can scroll, and slides the rest of the way.
import { Component } from 'react';
import { flushSync } from 'react-dom';
import { canAnimate, DUR, EASE, scrollerOf, TIMING, transitionActive } from '../../motion';

const HIDDEN = { opacity: 0, transform: 'translateY(-8px)' };
const writing = (box) => box.contains(document.activeElement) && document.activeElement.matches('input, textarea, [contenteditable=true]');

// Keeps the browser from correcting the same thing. (Not every one does.) Returns what lets it do so again.
function hold(scroller) {
  scroller.style.overflowAnchor = 'none';
  return () => requestAnimationFrame(() => requestAnimationFrame(() => (scroller.style.overflowAnchor = '')));
}

const slide = (el, margin, from, to = 0) => el.animate({ [margin]: [`${from}px`, `${to}px`] }, { duration: TIMING.fold.enter, easing: EASE.emphasizedDecelerate });
// Where the text begins. (The box may stick lower down than it belongs.)
const textAt = (box) => (box.nextElementSibling ? box.nextElementSibling.getBoundingClientRect().top : box.getBoundingClientRect().bottom);

// Where the line begins that is being written in. (A long field without lines of its own only knows where it begins itself.)
function lineTop() {
  const el = document.activeElement;
  const at = el.isContentEditable && getSelection().rangeCount ? getSelection().getRangeAt(0) : null;
  const node = at?.startContainer;
  return (at?.getClientRects()[0] || (node?.nodeType === Node.TEXT_NODE ? node.parentElement : node || el).getBoundingClientRect()).top;
}

/** Whether someone writes in the text behind the box, at a line (or in a field) that shows. */
export function writesInSight(box) {
  if (!writing(box.parentElement)) return false;
  const el = document.activeElement;
  const { top, bottom } = el.isContentEditable ? { top: lineTop(), bottom: lineTop() } : el.getBoundingClientRect();
  return bottom >= 0 && top < window.innerHeight;
}

function comeIn(box, scroller, sticks) {
  const height = box.offsetHeight;
  const top = scroller === document.scrollingElement ? 0 : scroller.getBoundingClientRect().top;
  const stop = top + (parseFloat(getComputedStyle(box).top) || 0); // where it sticks
  const above = textAt(box) - height - stop; // how much of what is above the text shows
  const was = scroller.scrollTop;
  const line = writing(box.parentElement) ? lineTop() - height : null; // where it was
  if (above < 0) scroller.scrollTop = was + height - (line > top ? Math.max(stop + height - line, 0) : 0); // (not behind the bar)
  else if (sticks && line !== null) scroller.scrollTop = was + Math.min(height, above);
  if (!canAnimate()) return;
  slide(box, 'marginBottom', scroller.scrollTop - was - height);
  box.firstElementChild.animate([HIDDEN, {}], { duration: TIMING.fold.enter, easing: EASE.emphasizedDecelerate });
}

/**
 * Plays the coming of a bar. Put it behind the bar; it draws nothing. (A component, as only those hear of a change before it
 * is on the page.)
 *   box     a ref to the element around the bar, which is there before it, empty. It comes before the text and has all the
 *           room in it that the bar takes
 *   on      whether the bar shows
 *   sticks  it sticks to the top of the screen: it may take the place of what is above a text that is being written in
 *   chip    when this changes, the row above may come or go: the text slides then too
 */
export class BarMotion extends Component {
  getSnapshotBeforeUpdate(prev) {
    const { box, on, chip } = this.props;
    const comes = on && !prev.on;
    if (!comes && prev.chip === chip) return null;
    const scroller = scrollerOf(box.current);
    return { comes, scroller, release: hold(scroller), text: textAt(box.current) };
  }

  componentDidUpdate(_prev, _state, before) {
    if (!before) return;
    const { box, sticks } = this.props;
    const { comes, scroller, release, text } = before;
    if (comes) comeIn(box.current, scroller, sticks);
    else {
      const up = text - textAt(box.current);
      const back = Math.min(Math.max(up, 0), scroller.scrollTop);
      if (back) scroller.scrollTop -= back;
      if (up !== back && canAnimate()) slide(box.current, 'marginTop', up - back);
    }
    setTimeout(release, TIMING.fold.enter);
  }

  // With the page it is in the picture of it, or that has just been drawn without it.
  componentDidMount() {
    const { box, on, sticks } = this.props;
    if (on && !transitionActive()) comeIn(box.current, scrollerOf(box.current), sticks);
  }

  render() {
    return null;
  }
}

/** Takes it away again: remove() has to take the bar out of the box. Returns what calls that off. */
export function goOut(box, remove) {
  const bar = box.firstElementChild;
  const height = box.offsetHeight;
  const scroller = scrollerOf(box);
  const release = hold(scroller);
  const was = scroller.scrollTop;
  const back = Math.min(height, was);
  const moves = [];
  if (canAnimate()) {
    // The page scrolls back at once, with the bar staying where it was. What is left of the way the text slides.
    const at = bar.getBoundingClientRect().top;
    const how = { duration: TIMING.fold.exit, easing: EASE.emphasized, fill: 'forwards' };
    moves.push(box.animate({ marginBottom: [`${-back}px`, `${-height}px`] }, how));
    scroller.scrollTop = was - back;
    const y = at - bar.getBoundingClientRect().top;
    moves.push(bar.animate([{ transform: `translateY(${y}px)` }, { opacity: 0, transform: `translateY(${y - 8}px)` }], { ...how, duration: DUR.short3, easing: EASE.emphasizedAccelerate }));
  }
  const id = setTimeout(() => {
    flushSync(remove);
    moves.forEach((m) => m.cancel());
    if (!moves.length) scroller.scrollTop = was - back;
    release();
  }, moves.length ? TIMING.fold.exit : 0);
  return () => {
    clearTimeout(id);
    moves.forEach((m) => m.cancel());
    release();
  };
}
