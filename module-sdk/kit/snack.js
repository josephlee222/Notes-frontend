// The message at the bottom of the page, with a way to undo what it tells of. (For one without a button there is also ui.toast() in the SDK: the
// app's own, which stays when the page goes.)
import { el, giveBack, say, topmost } from './elements.js';
import { animate, leave } from './motion.js';
import { t } from './texts.js';

let shown = null;
let before = null; // what had the focus before the button in it got it

/**
 * Say something for a moment: snack(t('Card deleted'), { undo: () => put(card) }).
 * undo: puts a button Undo in it; action: another one, { label, run }; keep: it stays until it is said otherwise; quiet: not over something that was just
 * said. Gives a function that takes it away if it is still there.
 */
export function snack(text, { undo, action = undo && { label: t('Undo'), run: undo }, keep = false, quiet = false } = {}) {
  if (quiet && shown) return () => {};
  hideSnack();
  const button = action && el('button', { type: 'button', onclick: () => shown === mine && (hideSnack(), action.run()) }, action.label);
  // (Whoever still holds down the key from what this undoes didn't press this one.)
  button?.addEventListener('keydown', (e) => e.repeat && e.preventDefault());
  const mine = el('div', { class: 'snack', 'data-keep': keep }, el('span', null, text), button);
  shown = mine;
  before = null;
  topmost().append(mine);
  say(text);
  const from = mine.offsetTop < innerHeight / 2 ? -16 : 16; // (from the edge that it is at)
  animate(mine, [{ opacity: 0, transform: `translate(-50%, ${from}px)` }, { opacity: 1, transform: 'translate(-50%, 0)' }], { duration: 200 });
  let timer = 0;
  let pointed = false; // (by a mouse: what a finger touched counts as :hover until something else is)
  const wait = () => {
    clearTimeout(timer);
    if (!keep) timer = setTimeout(over, action ? 7000 : 4000);
  };
  // It stays while it is pointed at or has the focus. (Looked up then: nobody tells when it went from under the pointer, as with the dialog that it was in.)
  const over = () => ((pointed && mine.matches(':hover')) || mine.contains(document.activeElement) ? wait() : shown === mine && hideSnack());
  mine.addEventListener('pointerenter', (e) => (pointed = e.pointerType !== 'touch'));
  mine.addEventListener('pointerleave', () => ((pointed = false), wait()));
  mine.addEventListener('focusin', (e) => (before ||= e.relatedTarget));
  mine.addEventListener('focusout', wait);
  wait();
  return () => shown === mine && hideSnack();
}

/** Take the message away. kept: only if it is one that stays. */
export function hideSnack({ kept = false } = {}) {
  if (!shown || (kept && !('keep' in shown.dataset))) return;
  const old = shown;
  shown = null;
  const byKey = old.querySelector(':focus-visible');
  leave(old);
  if (byKey) giveBack(before);
}
