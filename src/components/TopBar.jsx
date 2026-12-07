import { AppBar, IconButton, Toolbar, Typography } from '@mui/material';
import MenuIcon from '@mui/icons-material/Menu';
import ArrowBack from '@mui/icons-material/ArrowBack';
import { useNavigate } from 'react-router-dom';
import { useShell } from './shell';
import { navTransition } from '../motion';

export default function TopBar({ title, back, children }) {
  const nav = useNavigate();
  const { openDrawer } = useShell();
  return (
    <AppBar position="sticky" sx={{ pt: 'env(safe-area-inset-top)', viewTransitionName: 'appbar' }}>
      <Toolbar>
        {back ? (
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
