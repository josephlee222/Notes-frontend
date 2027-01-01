// Which of the module's pages is open: the first one, and those that were opened from there, one on the other.
import { useSyncExternalStore } from 'react';

const scroller = () => document.scrollingElement;
let count = 0;
let stack = [{ id: 0, name: null, props: {}, top: 0 }];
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

/** Open another page over this one, by its name in <Pages>, with props for it. The app bar then has a back arrow. */
export function openPage(name, props = {}) {
  const here = stack.at(-1);
  here.top = scroller()?.scrollTop || 0;
  go([...stack, { id: ++count, name, props, top: 0 }], 1);
}
/** Back to the page before. */
export const goBack = () => stack.length > 1 && go(stack.slice(0, -1), -1);

export const useStack = () => useSyncExternalStore(subscribe, () => stack);
export const lastWay = () => way;
/** A page that is shown again is where it was. */
export const scrollBack = (page) => scroller()?.scrollTo({ top: page.top, behavior: 'instant' });
