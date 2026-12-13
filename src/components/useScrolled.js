import { useEffect, useState } from 'react';
import { scrollYOf, useScroller } from './pane';

// True once the page the bar belongs to has scrolled, so the bar can tint like Material 3.
export function useScrolled() {
  const scroller = useScroller();
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(scrollYOf(scroller) > 4);
    scroller.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => scroller.removeEventListener('scroll', onScroll);
  }, [scroller]);
  return scrolled;
}
