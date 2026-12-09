import { useEffect, useState } from 'react';
import { AppBar, IconButton, Toolbar, Typography } from '@mui/material';
import MenuIcon from '@mui/icons-material/Menu';
import ArrowBack from '@mui/icons-material/ArrowBack';
import { useNavigate } from 'react-router-dom';
import { useShell } from './shell';
import { navTransition } from '../motion';
import { scrollYOf, usePane, useScroller } from './pane';
import Close from '@mui/icons-material/Close';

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

// `back` shows a back arrow (or a close button in the editor pane); `onBack` replaces what it does,
// so a page can pick its own transition back (the editor shrinks into its card).
export default function TopBar({ title, back, onBack, children, bg }) {
  const nav = useNavigate();
  const { openDrawer, rail } = useShell();
  const pane = usePane();
  const scrolled = useScrolled();
  return (
    <AppBar
      position="sticky"
      sx={{
        pt: 'env(safe-area-inset-top)',
        viewTransitionName: pane ? 'none' : 'appbar',
        ...(bg ? { bgcolor: bg } : scrolled ? { bgcolor: 'surface.scrolled' } : {}),
        ...(bg && scrolled ? { boxShadow: '0 1px 0 rgba(0,0,0,.08)' } : {}),
      }}
    >
      <Toolbar>
        {back && pane ? (
          <IconButton edge="start" color="inherit" aria-label="Close note" onClick={onBack || (() => nav(`/${location.search}`))}>
            <Close />
          </IconButton>
        ) : back ? (
          <IconButton edge="start" color="inherit" aria-label="Back" onClick={onBack || (() => navTransition(back === 'axis' ? 'back' : 'close', () => (history.state?.idx > 0 ? nav(-1) : nav('/', { replace: true }))))}>
            <ArrowBack />
          </IconButton>
        ) : rail ? null : (
          <IconButton edge="start" color="inherit" aria-label="Open menu" onClick={openDrawer}>
            <MenuIcon />
          </IconButton>
        )}
        <Typography variant="h6" sx={{ flex: 1, ml: back || !rail ? 1 : 0, fontWeight: 500 }} noWrap>
          {title}
        </Typography>
        {children}
      </Toolbar>
    </AppBar>
  );
}
