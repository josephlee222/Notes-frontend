import { useContext, useEffect, useState } from 'react';
import { NotesPausedContext } from '../../hooks';
import { scrollYOf, useScroller } from '../../components/pane';

// The FAB hides while the user scrolls down and comes back on the way up. Only scrolling the user
// does counts: the list restoring its position when you come back from a note is not a scroll down.
export function useHideOnScroll() {
  const [hidden, setHidden] = useState(false);
  const root = useScroller();
  const paused = useContext(NotesPausedContext);
  useEffect(() => {
    let last = scrollYOf(root);
    let ticking = false;
    // A tap (on Back, say) is not scrolling, so taps and clicks don't count; a fling keeps going for a moment.
    let input = 0;
    const SCROLL_KEYS = new Set(['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' ']);
    const onInput = (e) => {
      if (e.type === 'keydown' && !SCROLL_KEYS.has(e.key)) return;
      if (e.type === 'pointermove' && !e.buttons) return;
      input = performance.now();
    };
    const inputEvents = ['wheel', 'touchmove', 'keydown', 'pointermove'];
    inputEvents.forEach((t) => root.addEventListener(t, onInput, { passive: true }));
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        const y = scrollYOf(root);
        const byUser = performance.now() - input < 1500;
        // A hidden list (behind a note on phones) shares the window's scrolling with the note.
        if (!byUser || paused?.current) {
          last = y;
          if (y <= 80 && !paused?.current) setHidden(false);
        } else if (Math.abs(y - last) > 8) {
          setHidden(y > last && y > 80);
          last = y;
        }
        ticking = false;
      });
    };
    root.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      root.removeEventListener('scroll', onScroll);
      inputEvents.forEach((t) => root.removeEventListener(t, onInput));
    };
  }, [root, paused]);
  return hidden;
}
