// Where the keyboard and screen readers go when the page changes: into the new page. What had the focus went with the old
// page, so without this they would be nowhere, and the next Tab would start before the menu and all the cards.
// People with a mouse or a finger notice nothing of it: nothing scrolls, no ring shows and no keyboard comes up.
// (Not in motion/index.js: backstack.js needs a browser, and tests without one use the rest of motion.)
import { afterModals } from '../backstack';
import { PAGE_TITLE } from '../usePageTitle';
import { afterTransition } from './hooks';

const isField = (el) => el?.isContentEditable || /^(INPUT|TEXTAREA)$/.test(el?.tagName);

// ('typing' in a field: phones do that too.)
let last = '';
let tab = false;
/** What the person used last: 'keys', 'typing', 'mouse', 'touch', 'pen' or ''. */
export const usedLast = () => last;
if (typeof window !== 'undefined') {
  window.addEventListener('pointerdown', (e) => ((last = e.pointerType), (tab = false)), true);
  window.addEventListener('keydown', (e) => (last = isField(e.target) && e.key !== 'Escape' && !(e.ctrlKey || e.metaKey || e.altKey) ? 'typing' : 'keys'), true);
  window.addEventListener('keydown', (e) => (tab = e.key === 'Tab'), true);
  window.addEventListener('focusin', () => tab && requestAnimationFrame(clearOfBars));
}

// Where the window scrolls (on phones, and on computers at 400%), bars lie over its top and bottom, and browsers count what
// is behind them as in view: what the Tab key goes to moves out from there. (Where a page scrolls by itself: nothing.)
const BAR = 72;
function clearOfBars() {
  const el = document.activeElement; // (another one by now where a field takes the place of a text)
  if (el === document.body || el.isContentEditable || el.tagName === 'TEXTAREA') return; // (a text is where its caret is)
  for (let p = el; p; p = p.parentElement) if (/sticky|fixed/.test(getComputedStyle(p).position)) return; // in a bar itself
  const { top, bottom } = el.getBoundingClientRect();
  if (top < BAR) window.scrollBy(0, top - BAR);
  else if (bottom > innerHeight - BAR) window.scrollBy(0, Math.min(bottom - innerHeight + BAR, top - BAR));
}

let watch = null;

/**
 * Puts the focus on the page itself: on what scrolls, so that the arrow keys and Page Down work at once, or on phones,
 * where the window scrolls, on what comes after the bar. The page's title is its name. Only for now: if a page could
 * always have the focus, a click on its empty space would move it there.
 */
export function focusPage() {
  const main = document.querySelector('[role=main]');
  if (!main) return;
  const body = main.querySelector('[data-page-body]') || main.querySelector('header ~ div, [data-page-content] > div');
  const el = body || main;
  const extra = { tabindex: -1, ...(body && { role: 'group', 'aria-labelledby': PAGE_TITLE }) };
  for (const name in extra) el.setAttribute(name, extra[name]);
  el.addEventListener('blur', function over(e) {
    // Only the window lost it, for now, or a dialog has it, which gives it back.
    if (document.activeElement === el || e.relatedTarget?.closest('.MuiModal-root')) return;
    el.removeEventListener('blur', over);
    for (const name in extra) el.removeAttribute(name);
    setTimeout(() => el.isConnected && watch?.disconnect());
  });
  // A note that was still loading, or locked, makes place for the real one, and the focus goes along to that.
  watch?.disconnect();
  watch = new MutationObserver((_, me) => {
    if (el.isConnected) return;
    me.disconnect();
    // (Only on this page: when the page itself went, followPage knows where to go, such as to the card of a closed note.)
    if (main.isConnected && document.activeElement === document.body) focusPage();
  });
  watch.observe(main, { childList: true, subtree: true });
  el.style.outline = 'none'; // a ring is for what can be pressed
  el.focus({ preventScroll: true });
}

// The card of the note that was just closed. Not after a click or typing: a space would open the note again, or a ring show.
function cardOf(from) {
  if (last === 'mouse' || last === 'typing' || !from.startsWith('/note/')) return null;
  return document.querySelector(`[role=main] [data-vt-role=card][data-vt-note="${CSS.escape(decodeURIComponent(from.slice(6)))}"] .MuiCardActionArea-root`);
}

/**
 * The page changed (from: the path it had). Once the new one stands still and no menu lies over it, the focus goes to the
 * card of the note that was closed or else to the page, unless the page has put it somewhere itself (a new note's text)
 * or the person is typing beside it. Returns a function that calls it off.
 */
export function followPage(from) {
  let stopModals = () => {};
  const stop = afterTransition(() => {
    stopModals = afterModals(() => {
      const main = document.querySelector('[role=main]');
      const on = document.activeElement;
      if (isField(on) || (main !== on && main?.contains(on))) return;
      const card = cardOf(from);
      if (card) card.focus({ preventScroll: true });
      else focusPage();
    });
  });
  return () => {
    stop();
    stopModals();
  };
}
