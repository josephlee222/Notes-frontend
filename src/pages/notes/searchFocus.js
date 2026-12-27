import { useRef, useState } from 'react';
import { modalOpen } from '../../backstack';
import { isComposing, isEscape } from '../../keys';
import { focusPage } from '../../motion/focus';

/**
 * Whether someone is searching: the focus is in the search bar, in the filter chips or in one of their menus. The chips
 * show for that long. With the keyboard they come right after the field, and Escape in them ends the search (onEnd).
 * Returns { near, bar (props for the SearchHeader), chips (props for the box around them) }.
 */
export function useSearchFocus(onEnd) {
  const [near, setNear] = useState(false);
  const box = useRef(null);
  // A moment later, so that a tap on a chip lands before they hide.
  const left = () =>
    setTimeout(() => {
      if (!modalOpen() && !box.current?.contains(document.activeElement) && !document.activeElement?.closest('[role=search]')) setNear(false);
    }, 200);
  return {
    near,
    bar: {
      onFocusChange: (on) => (on ? setNear(true) : left()),
      onTab: (e) => {
        const chip = !e.shiftKey && !isComposing(e) && box.current?.querySelector('.MuiChip-root');
        if (!chip) return;
        e.preventDefault();
        chip.focus();
      },
    },
    chips: {
      ref: box,
      onBlur: left,
      onKeyDown: (e) => {
        if (!isEscape(e)) return;
        e.stopPropagation(); // (it would close the note beside the list as well)
        setNear(false);
        onEnd();
        focusPage();
      },
    },
  };
}
