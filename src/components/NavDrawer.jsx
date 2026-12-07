import { Box, Divider, Drawer, List, ListItemButton, ListItemIcon, ListItemText, Typography } from '@mui/material';
import NotesOutlined from '@mui/icons-material/NotesOutlined';
import AdminPanelSettingsOutlined from '@mui/icons-material/AdminPanelSettingsOutlined';
import SettingsOutlined from '@mui/icons-material/SettingsOutlined';
import LogoutOutlined from '@mui/icons-material/LogoutOutlined';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthContext';

export default function NavDrawer({ open, onClose, onLogout }) {
  const { user } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const go = (p) => {
    onClose();
    nav(p);
  };
  const items = [
    { to: '/', label: 'Notes', icon: <NotesOutlined /> },
    ...(user?.is_admin ? [{ to: '/admin', label: 'Manage users', icon: <AdminPanelSettingsOutlined /> }] : []),
    { to: '/settings', label: 'Settings', icon: <SettingsOutlined /> },
  ];
  return (
    <Drawer open={open} onClose={onClose}>
      <Box sx={{ width: 300, p: 1.5 }} role="navigation">
        <Box sx={{ px: 2, py: 2 }}>
          <Typography sx={{ fontWeight: 600 }} variant="h6">
            Cloud Notepad
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {user?.display_name || user?.username}
            {user?.is_admin ? ' · Admin' : ''}
          </Typography>
        </Box>
        <Divider sx={{ mb: 1 }} />
        <List>
          {items.map((i) => (
            <ListItemButton
              key={i.to}
              selected={loc.pathname === i.to}
              onClick={() => go(i.to)}
              sx={{ '&.Mui-selected': { bgcolor: 'primary.light', color: 'primary.contrastText' } }}
            >
              <ListItemIcon sx={{ color: 'inherit' }}>{i.icon}</ListItemIcon>
              <ListItemText primary={i.label} />
            </ListItemButton>
          ))}
          <ListItemButton
            onClick={() => {
              onClose();
              onLogout();
            }}
          >
            <ListItemIcon>
              <LogoutOutlined />
            </ListItemIcon>
            <ListItemText primary="Sign out" />
          </ListItemButton>
        </List>
      </Box>
    </Drawer>
  );
}
