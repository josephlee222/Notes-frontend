import { useLayoutEffect, useRef } from 'react';

const CONTROLS = 'input, button';

/**
 * A task that is changed is drawn anew, and one that is ticked leaves the list a moment later: the focus stays on the
 * same button of its row, or goes to that of the open task that stands there then, instead of getting lost. `box`: what
 * holds the rows (a ref). Returns the handlers for it.
 */
export function useRowFocus(box) {
  const held = useRef(null); // { el, key, control, place }
  useLayoutEffect(() => {
    const was = held.current;
    if (!was || was.el.isConnected || document.activeElement !== document.body) return;
    const open = [...box.current.querySelectorAll('[data-task-row][data-masonry-index]')];
    const row = open.find((r) => r.dataset.flip === was.key) || open[Math.min(was.place, open.length - 1)];
    held.current = null;
    row?.querySelectorAll(CONTROLS)[was.control]?.focus({ preventScroll: true });
  });
  return {
    onFocus(e) {
      const row = e.target.closest('[data-task-row]');
      held.current = row && { el: e.target, key: row.dataset.flip, control: [...row.querySelectorAll(CONTROLS)].indexOf(e.target), place: Number(row.dataset.masonryIndex) || 0 };
    },
    onBlur(e) {
      const { target } = e;
      // (Not when it is the row that goes.)
      queueMicrotask(() => target.isConnected && held.current?.el === target && (held.current = null));
    },
  };
}
