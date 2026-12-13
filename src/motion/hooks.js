import { useEffect, useLayoutEffect, useState } from 'react';
import { holdTransition, transitionActive } from './transitions';

let finishWaiters = new Set();
const poll = () => {
  if (transitionActive()) return requestAnimationFrame(poll);
  const w = finishWaiters;
  finishWaiters = new Set();
  w.forEach((f) => f());
};
/** Calls fn once no page transition is running (now, if none is); returns a function that cancels it. */
export const afterTransition = (fn) => {
  if (!transitionActive()) return fn(), () => {};
  if (!finishWaiters.size) requestAnimationFrame(poll);
  finishWaiters.add(fn);
  return () => finishWaiters.delete(fn);
};

/**
 * An enter animation class for content that appears inside a page (a swapped body, a banner),
 * or nothing when the element mounts as part of a page transition, which already animates it.
 */
export function useEnterClass(className) {
  const [cls] = useState(() => (transitionActive() ? undefined : className));
  return cls;
}

/**
 * False until the page transition the component mounted in has finished. Parts of a page that
 * aren't needed for its first picture (side panels, suggestions, closed dialogs) wait for it,
 * so the transition starts in one frame.
 */
export function useAfterTransition() {
  const [done, setDone] = useState(() => !transitionActive());
  useEffect(() => (done ? undefined : afterTransition(() => setDone(true))), [done]);
  return done;
}

/** Hold the page transition while `waiting` (the page's data isn't on screen yet), up to `max` ms (300 by default). */
export function useTransitionHold(waiting, max) {
  useLayoutEffect(() => (waiting ? holdTransition(max) : undefined), [waiting, max]);
}

/** Children mount the first time `open` is true and then stay, so their exit animation can play. */
export function MountOnOpen({ open, children }) {
  const [seen, setSeen] = useState(open);
  if (open && !seen) setSeen(true);
  return seen ? children : null;
}
