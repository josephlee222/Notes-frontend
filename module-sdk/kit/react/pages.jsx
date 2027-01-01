import { Activity, useLayoutEffect, useRef } from 'react';
import { Box } from '@mui/material';
import { isTyping } from '../keys.js';
import { animate } from '../motion.js';
import { drawBar } from './bar.js';
import { comeBack, lastWay, useStack } from './stack.js';
import { Safe } from './states.jsx';

/**
 * The pages of your module, by name; the first one is where it starts: <Pages list={List} recipe={Recipe} />. openPage('recipe', { id }) opens one over
 * it, with { id } as its props, and goBack(), the arrow in the app bar and the back button of the phone or the browser go back. The pages under it stay as they are,
 * with what was typed, opened and scrolled there; their effects stop, and run again when they are shown.
 */
export function Pages(pages) {
  const stack = useStack();
  useLayoutEffect(drawBar, [stack]); // (the page that is open now may have no <TopBar>)
  return stack.map((page, i) => {
    const Shown = pages[page.name ?? Object.keys(pages)[0]];
    return (
      <Activity key={page.id} mode={i === stack.length - 1 ? 'visible' : 'hidden'}>
        <Coming page={page}>
          <Safe>
            <Shown {...page.props} />
          </Safe>
        </Coming>
      </Activity>
    );
  });
}

function Coming({ page, children }) {
  const node = useRef(null);
  const had = useRef(null); // what had the focus here last
  // (Runs each time that the page is shown.)
  useLayoutEffect(() => {
    if (!lastWay()) return;
    comeBack(page);
    // (Only a fade: with a transform, what is fixed to the window would hang on the page until it ends. <Page> moves what is in it.)
    animate(node.current, [{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: 'linear' });
    // Who goes on with the keyboard is where they were on a page that shows again, and at the beginning of a new one. (A field would bring up the keys of a phone.)
    if (document.activeElement !== document.body && document.activeElement?.checkVisibility?.() !== false) return;
    const to = lastWay() < 0 && had.current?.isConnected && !isTyping({ target: had.current }) ? had.current : node.current;
    if (to === node.current) {
      to.tabIndex = -1; // (only for now: a press beside everything isn't meant for the page)
      to.addEventListener('blur', () => to.removeAttribute('tabindex'), { once: true });
    }
    to.focus({ preventScroll: true });
  }, [page]);
  return (
    <div ref={node} style={{ outline: 'none' }} onFocus={(e) => e.target !== node.current && node.current.contains(e.target) && (had.current = e.target)}>
      {children}
    </div>
  );
}

/**
 * What a page of the app has around it: room at its sides, and no wider than one can read. width: in px. fab: a button that floats over it (MUI's
 * <Fab>), at the corner where the app has its own.
 */
export function Page({ width = 720, fab, children, sx, ...props }) {
  const node = useRef(null);
  useLayoutEffect(() => {
    const way = lastWay();
    if (way) animate(node.current, [{ transform: `translateX(${way * 24}px)` }, { transform: 'none' }]);
  }, []);
  const floats = !!fab;
  useLayoutEffect(() => {
    if (!floats) return undefined;
    // (A message on a phone is above it: hosts.jsx.)
    const root = document.documentElement.style;
    root.setProperty('--fab', '80px');
    return () => root.removeProperty('--fab');
  }, [floats]);
  return (
    <>
      <Box ref={node} component="main" {...props} sx={[{ maxWidth: width, mx: 'auto', px: { xs: 2, sm: 3 }, pt: 2, pb: fab ? 12 : 4 }, sx].flat()}>
        {children}
      </Box>
      {/* (The class: MUI keeps it in its place when the scroll bar goes, under a dialog.) */}
      {fab && <Box className="mui-fixed" sx={{ position: 'fixed', zIndex: 'fab', right: { xs: 16, sm: 24 }, bottom: { xs: 'max(16px, env(safe-area-inset-bottom))', sm: 24 } }}>{fab}</Box>}
    </>
  );
}
