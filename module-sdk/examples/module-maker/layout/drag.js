// Dragging parts with a mouse, a finger or a pen: from the list of parts, on the canvas and in the outline. A mouse takes hold after a few px, a finger when it rests a moment, so that
// the page still scrolls. What is dragged: { tile, label, icon } for a new part, { own: tile, label, icon } for one of one's own, { name, label, icon } for one that is there.
const FAR = 4; // px before a mouse drags
const HOLD = 250; // ms before a finger does
const SHAKE = 9; // px that it may move meanwhile
const EDGE = 48; // px at the end of what scrolls where it goes on by itself
const SPEED = 14; // px a frame at most

/**
 * makeDrag({ onDrop(what, drop) }) gives
 *   grab(event, what, { handle })   call it from onPointerDown. A press that doesn't move stays a press. handle: nothing scrolls there, so a finger needn't rest first
 *   addTarget(target)      where something can go: { box(), find({ x, y }, what), scroller? }. find gives a drop ({ inside, at, … }) or null. Gives a function that takes it away
 *   state, onChange(fn)    { what, target, drop } while something is dragged, else null: a new one whenever that changes
 *   onMove(fn)             fn(x, y) in every frame, for what follows the finger
 */
export function makeDrag({ onDrop }) {
  const targets = new Set();
  const listeners = new Set();
  const movers = new Set();
  let stop = null;
  const it = {
    state: null,
    grab,
    cancel: () => stop?.(),
    addTarget: (target) => (targets.add(target), () => targets.delete(target)),
    onChange: (fn) => (listeners.add(fn), () => listeners.delete(fn)),
    onMove: (fn) => (movers.add(fn), () => movers.delete(fn)),
  };
  const set = (state) => {
    it.state = state;
    listeners.forEach((fn) => fn());
  };

  function grab(event, what, { handle = false } = {}) {
    if (event.button > 0 || event.ctrlKey || stop) return;
    const touch = event.pointerType === 'touch';
    const rests = touch && !handle;
    const first = { x: event.clientX, y: event.clientY };
    const id = event.pointerId;
    let at = first;
    let frame = 0;
    const timer = rests && setTimeout(begin, HOLD);
    const far = () => Math.hypot(at.x - first.x, at.y - first.y);

    function begin() {
      if (it.state) return;
      // (So that it goes on outside of the frame, too.)
      if (!touch) document.documentElement.setPointerCapture?.(id);
      else navigator.vibrate?.(8);
      getSelection()?.removeAllRanges();
      document.documentElement.toggleAttribute('data-dragging', true);
      set({ what, target: null, drop: null });
      tick();
    }
    function tick() {
      frame = requestAnimationFrame(tick);
      movers.forEach((fn) => fn(at.x, at.y));
      const target = [...targets].findLast((one) => within(one.box(), at)) || null;
      if (target?.scroller) scrollNear(target.scroller(), at);
      const drop = target?.find(at, what) || null;
      const now = it.state;
      if (now.target !== target || !same(now.drop, drop)) set({ what, target, drop });
    }
    const onMove = (e) => {
      if (e.pointerId !== id) return;
      at = { x: e.clientX, y: e.clientY };
      if (it.state) e.preventDefault();
      else if (touch ? far() > SHAKE : far() > FAR) {
        if (rests) end();
        else begin();
      }
    };
    const onUp = (e) => {
      if (e.pointerId !== id) return;
      const { state } = it;
      if (state) swallowClick();
      end();
      if (state?.drop) onDrop(state.what, state.drop);
    };
    const onCancel = (e) => e.pointerId === id && end();
    const onKey = (e) => {
      if (!it.state || e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      end();
      addEventListener('pointerup', swallowClick, { once: true, capture: true }); // (the button is still down)
    };
    const onMenu = (e) => touch && e.preventDefault();
    function end() {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      removeEventListener('pointermove', onMove);
      removeEventListener('pointerup', onUp);
      removeEventListener('pointercancel', onCancel);
      removeEventListener('blur', end);
      removeEventListener('keydown', onKey, true);
      removeEventListener('contextmenu', onMenu, true);
      document.documentElement.removeAttribute('data-dragging');
      if (document.documentElement.hasPointerCapture?.(id)) document.documentElement.releasePointerCapture(id);
      stop = null;
      if (it.state) set(null);
    }
    addEventListener('pointermove', onMove, { passive: false });
    addEventListener('pointerup', onUp);
    addEventListener('pointercancel', onCancel);
    addEventListener('blur', end);
    addEventListener('keydown', onKey, true);
    addEventListener('contextmenu', onMenu, true);
    stop = end;
  }
  return it;
}
const within = (r, { x, y }) => r && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
const same = (a, b) => a === b || (!!a && !!b && a.inside === b.inside && a.at === b.at && a.same === b.same && a.where === b.where && a.row === b.row && a.line?.y === b.line?.y && a.line?.x === b.line?.x);

/** The press that ends a drag isn't one. */
function swallowClick() {
  const no = (e) => {
    e.preventDefault();
    e.stopPropagation();
  };
  addEventListener('click', no, { capture: true, once: true });
  setTimeout(() => removeEventListener('click', no, true), 50);
}
function scrollNear(node, { y }) {
  if (!node) return;
  const { top, bottom } = node.getBoundingClientRect();
  const by = y < top + EDGE ? (y - top - EDGE) / EDGE : y > bottom - EDGE ? (y - bottom + EDGE) / EDGE : 0;
  if (by) node.scrollTop += Math.round(Math.max(Math.min(by, 1), -1) * SPEED);
}
