// Movement, with the app's own curves and lengths. Someone who prefers less of it gets none.
import { DUR, EASE } from '../../src/motion/tokens.js';

export { DUR, EASE, transition } from '../../src/motion/tokens.js';

/** Whether the person prefers less motion. (A packed kit.css has 0s where it says 0ms here.) */
export const reduced = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--notes-medium')) === 0;

// The last animation of each element stays for as long as that does. (Chromium may throw one away that is over, and then take up the styles from while it began:
// after a dialog the page under it could no longer be pressed, one time in ten.)
const last = new WeakMap();
/**
 * Animate an element (Web Animations): animate(node, [{ opacity: 0 }, { opacity: 1 }], { duration: 200 }). Gives a promise that is
 * done when it is over, at once for who prefers less motion, and never fails. Its `animation` is the browser's, or null.
 */
export function animate(node, frames, options) {
  const animation = reduced() || !node.animate ? null : node.animate(frames, { duration: DUR.medium1, easing: EASE.standard, ...options });
  if (animation) last.set(node, animation);
  return Object.assign(animation ? animation.finished.then(() => {}, () => {}) : Promise.resolve(), { animation });
}

/** Something new comes in: a little from below, or from the side it belongs to (way: 1 for further in, -1 for back). */
export const enter = (node, { way = 0, delay = 0 } = {}) =>
  animate(node, [{ opacity: 0, transform: way ? `translateX(${way * 24}px)` : 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { delay, fill: 'backwards' });

/** Something goes: it can't be used any more, fades, and is taken off the page. The rest is for animate(): duration, easing. */
export function leave(node, { frames = [{ opacity: 1 }, { opacity: 0 }], ...rest } = {}) {
  node.inert = true;
  return animate(node, frames, { duration: 120, ...rest, fill: 'forwards' }).then(() => node.remove());
}
