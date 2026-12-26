import { useContext, useState } from 'react';
import { Box } from '@mui/material';
import { ScrollerContext, ScrollHostContext } from './pane';

// Wraps an area of the shell whose pages scroll in their own body. Everything inside, the page
// component's own hooks included, can read that body with useScroller(). With `on` false it is as if it weren't there.
export function ScrollHost({ on = true, children }) {
  const [scroller, setScroller] = useState(null);
  return (
    <ScrollHostContext.Provider value={on ? setScroller : null}>
      <ScrollerContext.Provider value={on ? scroller : null}>{children}</ScrollerContext.Provider>
    </ScrollHostContext.Provider>
  );
}

// A page: its title bar, then its content.
// Inside a ScrollHost (rail layout, side-by-side panes) the bar sits above a body that scrolls on its
// own, so scrollbars (the overlay ones on computers and the iPad's own) start below the bar. On phones
// the window scrolls and the bar stays sticky, which keeps tap-the-status-bar-to-scroll-up.
// `header` is the bar and anything pinned with it (tabs), `footer` a bar pinned to the bottom (it
// should be sticky for the phone layout), and `bodySx` styles the scrolling body.
export default function Page({ header, footer, children, bodySx }) {
  const register = useContext(ScrollHostContext);
  if (!register) {
    return (
      <>
        {header}
        {children}
        {footer}
      </>
    );
  }
  return (
    <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column', minHeight: 0 }}>
      {header && <Box sx={{ flexShrink: 0, position: 'relative', zIndex: 1100 }}>{header}</Box>}
      <Box
        ref={register}
        data-page-body=""
        sx={{ flex: 1, minHeight: 0, overflowY: 'auto', overflowX: 'hidden', position: 'relative', ...bodySx }}
      >
        {children}
      </Box>
      {footer && <Box sx={{ flexShrink: 0, position: 'relative', zIndex: 2 }}>{footer}</Box>}
    </Box>
  );
}
