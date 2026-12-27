// A panel to pick from while the board stays in use: a sheet from the bottom on narrow screens, which can be pushed down, and a card
// beside the board where there is room.
import { el, iconButton, reduced } from './dom.js';
import { t } from './i18n.js';

/** Whether panels come from the bottom. (page.css has the same line.) */
export const isNarrow = () => matchMedia('(max-width: 839px) and (min-height: 481px), (max-width: 599px)').matches;

/** head: what is beside its title; body: what is in it. onMove(): it came, went or changed its size. */
export function createPanel({ title, head = [], body, name, onMove }) {
  const label = el('h2', { id: `${name}-title` }, title);
  const close = iconButton('close', t('Close'), () => panel.close());
  const top = el('header', null, el('span', { class: 'grip', 'aria-hidden': 'true' }), label, close);
  const node = el('section', { class: `panel float ${name}`, 'aria-labelledby': `${name}-title`, hidden: true }, top, head, el('div', { class: 'scroll' }, body));
  let before = null; // what had the focus
  let whenGone = null;

  const panel = {
    node,
    scroller: node.lastChild,
    get isOpen() {
      return !node.hidden && !node.inert;
    },
    /** onClose runs once, when it goes. */
    open({ onClose } = {}) {
      whenGone = onClose || null;
      if (panel.isOpen) return;
      before = document.activeElement;
      node.hidden = false;
      node.inert = false;
      onMove();
      slide(away(), 'none', 280);
      close.focus({ preventScroll: true });
    },
    close({ focus = true } = {}) {
      if (!panel.isOpen) return;
      const had = node.contains(document.activeElement);
      node.inert = true;
      onMove();
      slide(node.style.transform || 'none', away(), 200).then(() => {
        if (!node.inert) return; // (opened again meanwhile)
        node.hidden = true;
        node.style.transform = '';
      });
      if (focus && had && before?.isConnected) before.focus({ preventScroll: true });
      whenGone?.();
      whenGone = null;
    },
    /** What it covers: { bottom } or { right }, in pixels. */
    get covers() {
      if (!panel.isOpen) return {};
      return isNarrow() ? { bottom: node.offsetHeight } : { right: node.offsetWidth + 12 };
    },
  };
  const away = () => (isNarrow() ? 'translateY(100%)' : 'translateX(calc(100% + 16px))');
  // The last one is taken off first: having closed the panel, it holds it off the screen for good, also while it is hidden.
  let sliding = null;
  function slide(from, to, duration) {
    const now = sliding?.playState === 'running' ? getComputedStyle(node).transform : from;
    sliding?.cancel();
    sliding = reduced() || !node.animate ? null : node.animate([{ transform: now }, { transform: to }], { duration, easing: 'cubic-bezier(0.2, 0, 0, 1)', fill: node.inert ? 'forwards' : 'none' });
    return Promise.resolve(sliding?.finished).catch(() => {});
  }

  // Pushed down with a finger on its head.
  let push = null;
  top.addEventListener('pointerdown', (e) => {
    if (!isNarrow() || e.target.closest('button') || e.button) return;
    push = { y: e.clientY, by: 0, at: e.timeStamp };
    top.setPointerCapture(e.pointerId);
  });
  top.addEventListener('pointermove', (e) => {
    if (!push) return;
    push.speed = (e.clientY - push.y - push.by) / Math.max(1, e.timeStamp - push.at);
    push.at = e.timeStamp;
    push.by = e.clientY - push.y;
    node.style.transform = `translateY(${push.by > 0 ? push.by : push.by / 8}px)`;
  });
  const letGo = () => {
    if (!push) return;
    const { by, speed = 0 } = push;
    push = null;
    if (by > node.offsetHeight * 0.35 || (by > 24 && speed > 0.5)) return panel.close();
    const from = node.style.transform;
    node.style.transform = '';
    if (from) slide(from, 'none', 200);
  };
  top.addEventListener('pointerup', letGo);
  top.addEventListener('pointercancel', letGo);
  return panel;
}
