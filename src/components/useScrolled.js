import { useContext, useEffect, useState } from 'react';
import { NotesPausedContext } from '../hooks';
import { scrollYOf, useScroller } from './pane';

// True once the page the bar belongs to has scrolled, so the bar can tint like Material 3.
export function useScrolled() {
  const scroller = useScroller();
  const [scrolled, setScrolled] = useState(false);
  // A hidden notes list (behind a note on phones) shares the window's scrolling with the note.
  const paused = useContext(NotesPausedContext);
  useEffect(() => {
    const onScroll = () => !paused?.current && setScrolled(scrollYOf(scroller) > 4);
    scroller.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => scroller.removeEventListener('scroll', onScroll);
  }, [scroller, paused]);
  return scrolled;
}
