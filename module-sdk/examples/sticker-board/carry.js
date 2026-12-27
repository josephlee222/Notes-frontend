// Dragging something out of a panel onto the board. With a mouse, press and move; on touch screens, press and hold first, so that the
// panel can still be scrolled.
const HOLD = 220;

/**
 * root: where the things are; item: a CSS selector of them.
 *   onTap(node, event)                 it was only pressed, or picked with a key
 *   onLift(node) -> what is shown under the finger, { node, w, h }          onMove(p)          onDrop(node, p or null)       p: on the window
 */
export function carry({ root, item, onTap, onLift, onMove, onDrop }) {
  let held = null;
  let over = false; // something was carried just now: the click that follows means nothing

  root.addEventListener('pointerdown', (e) => {
    over = false;
    const node = e.target.closest(item);
    if (!node || e.button || !e.isPrimary || held) return;
    const touch = e.pointerType !== 'mouse';
    const start = { x: e.clientX, y: e.clientY };
    let ghost = null;
    let moved = false; // it went somewhere since it was lifted
    let timer = 0;
    const place = (p) => {
      ghost.node.style.transform = `translate(${p.x - ghost.w / 2}px, ${p.y - ghost.h / 2}px)`;
      onMove(p);
    };
    const lift = (p) => {
      ghost = onLift(node);
      held = node;
      node.classList.add('carried');
      try {
        node.setPointerCapture(e.pointerId);
      } catch {
        /* it is up again already */
      }
      ghost.node.classList.add('ghost');
      document.body.append(ghost.node);
      place(p);
      if (touch) navigator.vibrate?.(8);
    };
    const move = (m) => {
      if (m.pointerId !== e.pointerId) return;
      const p = { x: m.clientX, y: m.clientY };
      const far = Math.hypot(p.x - start.x, p.y - start.y);
      moved ||= far > 8;
      if (ghost) place(p);
      else if (touch ? far > 8 : false) stop();
      else if (!touch && far > 5) lift(p);
    };
    const up = (m) => {
      if (m.pointerId !== e.pointerId) return;
      const was = ghost;
      stop();
      if (!was) return;
      over = true;
      const put = m.type === 'pointerup';
      onDrop(node, put && moved ? { x: m.clientX, y: m.clientY } : null);
      // (Held for a moment, and not carried anywhere: a slow tap.)
      if (put && !moved) onTap(node, m);
    };
    const key = (k) => {
      if (k.key !== 'Escape' || !ghost) return;
      k.preventDefault();
      k.stopPropagation();
      stop();
      over = true;
      onDrop(node, null);
    };
    const menu = (m) => touch && m.preventDefault();
    function stop() {
      clearTimeout(timer);
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', up);
      removeEventListener('pointercancel', up);
      removeEventListener('keydown', key, true);
      setTimeout(() => root.removeEventListener('contextmenu', menu), 50);
      ghost?.node.remove();
      ghost = null;
      held = null;
      node.classList.remove('carried');
    }
    addEventListener('pointermove', move);
    addEventListener('pointerup', up);
    addEventListener('pointercancel', up);
    addEventListener('keydown', key, true);
    root.addEventListener('contextmenu', menu);
    if (touch) timer = setTimeout(() => lift(start), HOLD);
  });
  // While something is carried on a touch screen the panel mustn't scroll. (Always there: Safari decides whether a touch scrolls before
  // a listener that is added on the way could stop it.)
  root.addEventListener('touchmove', (e) => held && e.cancelable && e.preventDefault(), { passive: false });
  root.addEventListener('dragstart', (e) => e.preventDefault());
  root.addEventListener('click', (e) => {
    const node = e.target.closest(item);
    if (node && !over) onTap(node, e);
    over = false;
  });
}
