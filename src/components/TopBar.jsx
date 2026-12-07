import { AppBar, IconButton, Toolbar, Typography } from '@mui/material';
import MenuIcon from '@mui/icons-material/Menu';
import ArrowBack from '@mui/icons-material/ArrowBack';
import { useNavigate } from 'react-router-dom';
import { useShell } from './shell';
import { navTransition } from '../motion';
import { usePane } from './pane';
import Close from '@mui/icons-material/Close';

export default function TopBar({ title, back, children }) {
  const nav = useNavigate();
  const { openDrawer } = useShell();
  const pane = usePane();
  return (
    <AppBar position="sticky" sx={{ pt: 'env(safe-area-inset-top)', viewTransitionName: pane ? 'none' : 'appbar' }}>
      <Toolbar>
        {back && pane ? (
          <IconButton edge="start" color="inherit" aria-label="Close note" onClick={() => nav(`/${location.search}`)}>
            <Close />
          </IconButton>
        ) : back ? (
          <IconButton edge="start" color="inherit" aria-label="Back" onClick={() => navTransition(back === 'axis' ? 'back' : 'close', () => (history.state?.idx > 0 ? nav(-1) : nav('/', { replace: true })))}>
            <ArrowBack />
          </IconButton>
        ) : (
          <IconButton edge="start" color="inherit" aria-label="Open menu" onClick={openDrawer}>
            <MenuIcon />
          </IconButton>
        )}
        <Typography variant="h6" sx={{ flex: 1, ml: 1, fontWeight: 500 }} noWrap>
          {title}
        </Typography>
        {children}
      </Toolbar>
    </AppBar>
  );
}
