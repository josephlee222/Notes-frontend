import { createContext, useContext } from 'react';

// True when the list and the editor are shown side by side (tablet and desktop).
export const PaneContext = createContext(false);
export const usePane = () => useContext(PaneContext);

// An area of the shell with a fixed height (the navigation-rail layout and each of the two panes).
// Pages there scroll in their own body below the title bar (see Page.jsx), so scrollbars, including
// the iPad's own, start under the bar instead of running across it. Phones scroll the whole window.
// The value is the setter the page's body registers itself with, or null while a page that must stay built scrolls
// with the window.
export const ScrollHostContext = createContext(undefined);
// True when pages here scroll in their own body (see Page.jsx).
export const useContained = () => !!useContext(ScrollHostContext);

// The element the current page scrolls in (null until it mounts), provided by the host.
export const ScrollerContext = createContext(null);
export const useScroller = () => useContext(ScrollerContext) || window;
export const scrollYOf = (t) => (t === window ? window.scrollY : t.scrollTop);
