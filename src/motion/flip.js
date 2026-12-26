import { Component } from 'react';
import { canAnimate } from './transitions';
import { DUR, EASE } from './tokens';

/**
 * Rows of a list that change places slide to the new one, instead of turning up there (FLIP: where was it, where is it
 * now, and play the way between the two with a transform). Rows carry data-flip={key}, a key that stays the same however
 * often the row itself is drawn anew. Only rows that are on screen before or after move; one that is new fades in.
 */
const sliding = new WeakMap(); // row -> its animation

const rowsIn = (box) => [...box.querySelectorAll('[data-flip]')].filter((el) => el.offsetParent !== null);
const measure = (box) => new Map(rowsIn(box).map((el) => [el.dataset.flip, el.getBoundingClientRect()]));

function play(box, before) {
  const rows = rowsIn(box);
  // Where they stand now, without the slides that were still going on.
  for (const el of rows) sliding.get(el)?.cancel();
  const now = rows.map((el) => el.getBoundingClientRect());
  const high = window.innerHeight;
  const seen = (r) => r.bottom > 0 && r.top < high;
  rows.forEach((el, i) => {
    const was = before.get(el.dataset.flip);
    const dy = was ? was.top - now[i].top : 0;
    const dx = was ? was.left - now[i].left : 0;
    if (was ? (!dy && !dx) || !(seen(was) || seen(now[i])) : !seen(now[i])) return;
    // From far away it comes in from just past the edge: a row flying across several screens is only a flicker.
    const y = Math.max(-high, Math.min(high, dy));
    const way = was ? [{ transform: `translate(${dx}px, ${y}px)` }, { transform: 'none' }] : [{ opacity: 0, transform: 'translateY(-8px)' }, {}];
    const a = el.animate(way, { duration: was ? DUR.medium1 : DUR.short4, easing: was ? EASE.emphasized : EASE.standardDecelerate });
    sliding.set(el, a);
  });
}

/** Slides the rows in `box` from where they are to where `update` puts them. update changes the page before it returns. */
export function flipRows(box, update) {
  const before = canAnimate() && measure(box);
  update();
  if (before) play(box, before);
}

/**
 * The same for changes React makes: slides the rows in `box` (a ref) whenever `on` changes, whoever changed them. A
 * component, as only those hear of a change before it is on the page. It draws nothing; put it anywhere beside the rows.
 * While the box has data-flip-off (a row is being dragged), they stay put.
 */
export class Flip extends Component {
  getSnapshotBeforeUpdate(prev) {
    const box = this.props.box.current;
    return prev.on !== this.props.on && box && !box.hasAttribute('data-flip-off') && canAnimate() ? measure(box) : null;
  }

  componentDidUpdate(_prev, _state, before) {
    if (before && this.props.box.current) play(this.props.box.current, before);
  }

  render() {
    return null;
  }
}
