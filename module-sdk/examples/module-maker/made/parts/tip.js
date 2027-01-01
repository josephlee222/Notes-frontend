// The small label beside what one points at in a chart: with a mouse over it, or after a tap. There is one for all of the page, over everything that is on it.
import { animate, el, topmost } from 'notes-kit';

const EDGE = 8;
let tip = null;
/** Shows these words over a place on the page, { left, top, width } as getBoundingClientRect() gives it. */
export function showTip(words, { left, top, width }) {
  const isNew = !tip?.isConnected;
  tip ||= el('div', { class: 'tip', 'aria-hidden': 'true' });
  if (isNew || tip.parentNode !== topmost()) topmost().append(tip);
  tip.textContent = words;
  const { offsetWidth: w, offsetHeight: h } = tip;
  const x = Math.min(Math.max(left + width / 2 - w / 2, EDGE), Math.max(innerWidth - w - EDGE, EDGE));
  const over = top - h - EDGE;
  tip.style.transform = `translate(${Math.round(x)}px, ${Math.round(over < EDGE ? top + EDGE * 2 : over)}px)`;
  if (isNew) animate(tip, [{ opacity: 0 }, { opacity: 1 }], { duration: 120 });
}
export const hideTip = () => tip?.remove();
