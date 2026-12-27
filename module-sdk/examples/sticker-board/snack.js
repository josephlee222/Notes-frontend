// The message at the bottom, with a way to undo what it tells of.
import { animate, el, say } from './dom.js';

let bar = null;
let timer = 0;

/** action: { label, run } */
export function snack(text, action) {
  hideSnack();
  const button = action && el('button', { type: 'button', onclick: () => (hideSnack(), action.run()) }, action.label);
  // (Whoever still holds down the key from what this undoes didn't press this one.)
  button?.addEventListener('keydown', (e) => e.repeat && e.preventDefault());
  const mine = (bar = el('div', { class: 'snack float' }, el('span', null, text), button));
  document.body.append(mine);
  say(text);
  animate(mine, [{ opacity: 0, transform: 'translate(-50%, 16px)' }, { opacity: 1, transform: 'translate(-50%, 0)' }], { duration: 200 });
  const wait = () => {
    clearTimeout(timer);
    timer = setTimeout(() => bar === mine && hideSnack(), action ? 7000 : 4500);
  };
  // Stays while it is pointed at or has the focus.
  mine.addEventListener('pointerenter', () => clearTimeout(timer));
  mine.addEventListener('focusin', () => clearTimeout(timer));
  mine.addEventListener('pointerleave', () => mine.contains(document.activeElement) || wait());
  mine.addEventListener('focusout', () => mine.matches(':hover') || wait());
  wait();
}
export function hideSnack() {
  if (!bar) return;
  clearTimeout(timer);
  const old = bar;
  bar = null;
  old.inert = true;
  animate(old, [{ opacity: 1 }, { opacity: 0 }], { duration: 120, fill: 'forwards' }).then(() => old.remove());
}
