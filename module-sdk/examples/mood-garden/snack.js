// The message at the bottom, with a way to undo what it tells of.
import { animate, el } from './dom.js';
import { t } from './words.js';

let bar = null;
let timer = 0;

export function snack(text, onUndo) {
  hideSnack();
  const mine = (bar = el('div', { class: 'snack', role: 'status' }, el('span', null, text), onUndo && el('button', { type: 'button', onclick: () => (hideSnack(), onUndo()) }, t('Undo'))));
  document.body.append(mine);
  animate(mine, [{ opacity: 0, transform: 'translate(-50%, 16px)' }, { opacity: 1, transform: 'translate(-50%, 0)' }], { duration: 200 });
  const wait = () => {
    clearTimeout(timer);
    timer = setTimeout(() => bar === mine && hideSnack(), onUndo ? 7000 : 4500);
  };
  // Stays while it is pointed at or has the focus.
  mine.addEventListener('pointerenter', () => clearTimeout(timer));
  mine.addEventListener('focusin', () => clearTimeout(timer));
  mine.addEventListener('pointerleave', wait);
  mine.addEventListener('focusout', wait);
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
