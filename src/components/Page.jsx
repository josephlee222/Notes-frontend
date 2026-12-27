import { Component, useCallback, useContext, useRef, useState } from 'react';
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

// For a page that stays built (see MaybeScrollHost in App.jsx) while the window's scrolling gives way to its own body's,
// or the other way round, as a phone is turned: what was under the bar is there again.
class KeepPlace extends Component {
  getSnapshotBeforeUpdate({ own }) {
    if (own === this.props.own) return null;
    const body = this.props.body.current;
    if (!(own ? body.scrollTop : window.scrollY)) return null;
    let el = body;
    for (let next = el; next; next = [...el.children].find((c) => c.getBoundingClientRect().bottom > 120)) el = next;
    return { el, top: el.getBoundingClientRect().top };
  }

  componentDidUpdate(prev, state, was) {
    if (was) (this.props.own ? this.props.body.current : window).scrollBy(0, was.el.getBoundingClientRect().top - was.top);
  }

  render() {
    return null;
  }
}

const NO_BOX = { display: 'contents' };

// A page: its title bar, then its content.
// Inside a ScrollHost (rail layout, side-by-side panes) the bar sits above a body that scrolls on its
// own, so scrollbars (the overlay ones on computers and the iPad's own) start below the bar. On phones
// the window scrolls and the bar stays sticky, which keeps tap-the-status-bar-to-scroll-up.
// `header` is the bar and anything pinned with it (tabs), `footer` a bar pinned to the bottom (it
// should be sticky for the phone layout), and `bodySx` styles the scrolling body.
export default function Page({ header, footer, children, bodySx }) {
  const register = useContext(ScrollHostContext);
  const body = useRef(null);
  const setBody = useCallback(
    (el) => {
      body.current = el;
      register?.(el);
    },
    [register],
  );
  if (register === undefined) {
    return (
      <>
        {header}
        {children}
        {footer}
      </>
    );
  }
  const own = !!register;
  return (
    <Box sx={own ? { height: '100%', display: 'flex', flexDirection: 'column', minHeight: 0 } : NO_BOX}>
      {header && <Box sx={own ? { flexShrink: 0, position: 'relative', zIndex: 1100 } : NO_BOX}>{header}</Box>}
      <Box
        ref={setBody}
        {...{ [own ? 'data-page-body' : 'data-page-content']: '' }}
        sx={own ? { flex: 1, minHeight: 0, overflowY: 'auto', overflowX: 'hidden', position: 'relative', ...bodySx } : NO_BOX}
      >
        {children}
      </Box>
      {footer && <Box sx={own ? { flexShrink: 0, position: 'relative', zIndex: 2 } : NO_BOX}>{footer}</Box>}
      <KeepPlace own={own} body={body} />
    </Box>
  );
}
