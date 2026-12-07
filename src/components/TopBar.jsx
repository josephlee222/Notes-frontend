import { AppBar, IconButton, Toolbar, Typography } from '@mui/material';
import MenuIcon from '@mui/icons-material/Menu';
import ArrowBack from '@mui/icons-material/ArrowBack';
import { useNavigate } from 'react-router-dom';
import { useShell } from './shell';

export default function TopBar({ title, back, children }) {
  const nav = useNavigate();
  const { openDrawer } = useShell();
  return (
    <AppBar position="sticky" sx={{ pt: 'env(safe-area-inset-top)' }}>
      <Toolbar>
        {back ? (
          <IconButton edge="start" color="inherit" aria-label="Back" onClick={() => (history.length > 1 ? nav(-1) : nav('/'))}>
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
