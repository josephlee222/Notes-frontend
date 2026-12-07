import { useEffect, useState } from 'react';
import { AppBar, IconButton, Toolbar, Typography } from '@mui/material';
import MenuIcon from '@mui/icons-material/Menu';
import ArrowBack from '@mui/icons-material/ArrowBack';
import { useNavigate } from 'react-router-dom';
import { useShell } from './shell';
import { navTransition } from '../motion';
import { usePane } from './pane';
import Close from '@mui/icons-material/Close';

// True once the page (or the pane the bar sits in) has scrolled, so the bar can tint like Material 3.
export function useScrolled() {
  const pane = usePane();
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const el = pane ? null : window;
    const targets = el ? [window] : [document.getElementById('list-pane'), document.getElementById('editor-pane')].filter(Boolean);
    const onScroll = () => {
      const y = el ? window.scrollY : Math.max(...targets.map((t) => t.scrollTop));
      setScrolled(y > 4);
    };
    targets.forEach((t) => t.addEventListener('scroll', onScroll, { passive: true }));
    onScroll();
    return () => targets.forEach((t) => t.removeEventListener('scroll', onScroll));
  }, [pane]);
  return scrolled;
}

export default function TopBar({ title, back, children, bg }) {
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
          <IconButton edge="start" color="inherit" aria-label="Close note" onClick={() => nav(`/${location.search}`)}>
            <Close />
          </IconButton>
        ) : back ? (
          <IconButton edge="start" color="inherit" aria-label="Back" onClick={() => navTransition(back === 'axis' ? 'back' : 'close', () => (history.state?.idx > 0 ? nav(-1) : nav('/', { replace: true })))}>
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
