import { useLayoutEffect, useRef } from 'react';

/**
 * Props for the element that holds selectable cards. While `selecting`, every card shows its mark
 * and unselected cards read as "not pressed" to screen readers. Both are set on the DOM, so select
 * mode starts and ends without re-rendering the cards. `selected` and `count` (cards on screen) tell
 * it when to look again.
 */
export function useSelectScope(selecting, selected, count) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const root = ref.current;
    if (!root) return;
    for (const b of root.querySelectorAll('.MuiCardActionArea-root')) {
      if (b.closest('[data-selected]')) continue; // the card sets aria-pressed itself
      if (selecting) b.setAttribute('aria-pressed', 'false');
      else b.removeAttribute('aria-pressed');
    }
  }, [selecting, selected, count]);
  return { ref, 'data-selecting': selecting ? '' : undefined };
}
