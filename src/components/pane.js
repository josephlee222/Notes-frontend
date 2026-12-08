import { createContext, useContext } from 'react';

// True when the list and the editor are shown side by side (tablet and desktop).
export const PaneContext = createContext(false);
export const usePane = () => useContext(PaneContext);

// With the navigation rail, pages scroll inside #page-scroll instead of the window. iPadOS home
// screen apps put fixed elements (the rail) in the wrong place when the window itself is the
// scroller and the page is shorter than the screen; the side-by-side layout never had that.
export const pageScroller = () => document.getElementById('page-scroll') || window;
export const scrollYOf = (t) => (t === window ? window.scrollY : t.scrollTop);
