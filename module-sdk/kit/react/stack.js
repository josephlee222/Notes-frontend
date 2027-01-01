// Which of the module's pages is open: the first one, and those that were opened from there, one on the other.
import { useSyncExternalStore } from 'react';

const scroller = () => document.scrollingElement;
let count = 0;
let stack = [{ id: 0, name: null, props: {}, top: 0, focus: null }];
let way = 0; // where the last step went: 1 further in, -1 back
const listeners = new Set();

function go(next, to) {
  stack = next;
  way = to;
  listeners.forEach((fn) => fn());
}
const subscribe = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

/** Open another page over this one, by its name in <Pages>, with props for it. The app bar then has a back arrow. alone: those that are open over the first page go, so that back
 *  leads to that one. */
export function openPage(name, props = {}, { alone = false } = {}) {
  const here = stack.at(-1);
  here.top = scroller()?.scrollTop || 0;
  here.focus = document.activeElement;
  go([...(alone ? stack.slice(0, 1) : stack), { id: ++count, name, props, top: 0, focus: null }], 1);
}
/** Back to the page before. */
export const goBack = () => stack.length > 1 && go(stack.slice(0, -1), -1);

export const openPages = () => stack;
export const useStack = () => useSyncExternalStore(subscribe, openPages);
export const lastWay = () => way;
/** A page that is shown again is where it was, and so are the keys. (Not after a press with a finger or a mouse: focusRing.js.) */
export function comeBack(page) {
  if (page.focus?.isConnected && !document.documentElement.hasAttribute('data-pointer')) page.focus.focus({ preventScroll: true });
  scroller()?.scrollTo({ top: page.top, behavior: 'instant' });
}
