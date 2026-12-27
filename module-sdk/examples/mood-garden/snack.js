// The message at the bottom, with a way to undo what it tells of.
import { animate, el, say } from './dom.js';
import { t } from './words.js';

let bar = null;
let timer = 0;

/** Gives the button that undoes, if there is one. */
export function snack(text, onUndo) {
  hideSnack();
  const undo = onUndo && el('button', { type: 'button', onclick: () => (hideSnack(), onUndo()) }, t('Undo'));
  // (Whoever still holds down Enter from what this undoes didn't press this one.)
  undo?.addEventListener('keydown', (e) => e.repeat && e.preventDefault());
  const mine = (bar = el('div', { class: 'snack' }, el('span', null, text), undo));
  document.body.append(mine);
  say(text);
  // From the edge that it is at (page.css).
  const from = mine.offsetTop < innerHeight / 2 ? -16 : 16;
  animate(mine, [{ opacity: 0, transform: `translate(-50%, ${from}px)` }, { opacity: 1, transform: 'translate(-50%, 0)' }], { duration: 200 });
  const wait = () => {
    clearTimeout(timer);
    timer = setTimeout(() => bar === mine && hideSnack(), onUndo ? 7000 : 4500);
  };
  // Stays while it is pointed at or has the focus.
  mine.addEventListener('pointerenter', () => clearTimeout(timer));
  mine.addEventListener('focusin', () => clearTimeout(timer));
  mine.addEventListener('pointerleave', () => mine.contains(document.activeElement) || wait());
  mine.addEventListener('focusout', () => mine.matches(':hover') || wait());
  wait();
  return undo;
}
export function hideSnack() {
  if (!bar) return;
  clearTimeout(timer);
  const old = bar;
  bar = null;
  old.inert = true;
  animate(old, [{ opacity: 1 }, { opacity: 0 }], { duration: 120, fill: 'forwards' }).then(() => old.remove());
}
