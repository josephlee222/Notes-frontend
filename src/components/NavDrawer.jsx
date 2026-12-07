import { Box, Divider, Drawer, List, ListItemButton, ListItemIcon, ListItemText, Typography } from '@mui/material';
import NotesOutlined from '@mui/icons-material/NotesOutlined';
import AdminPanelSettingsOutlined from '@mui/icons-material/AdminPanelSettingsOutlined';
import SettingsOutlined from '@mui/icons-material/SettingsOutlined';
import LogoutOutlined from '@mui/icons-material/LogoutOutlined';
import AlarmOutlined from '@mui/icons-material/AlarmOutlined';
import DeleteOutlined from '@mui/icons-material/DeleteOutlined';
import FolderOutlined from '@mui/icons-material/FolderOutlined';
import LabelOutlined from '@mui/icons-material/LabelOutlined';
import { ListSubheader } from '@mui/material';
import PeopleOutline from '@mui/icons-material/PeopleOutlined';
import ArchiveOutlined from '@mui/icons-material/ArchiveOutlined';
import DashboardCustomizeOutlined from '@mui/icons-material/DashboardCustomizeOutlined';
import InsightsOutlined from '@mui/icons-material/InsightsOutlined';
import CalendarMonthOutlined from '@mui/icons-material/CalendarMonthOutlined';
import StorefrontOutlined from '@mui/icons-material/StorefrontOutlined';
import { useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useNotes } from '../hooks';
import { collectLabels } from '../notes';
import { navTransition } from '../motion';
import { useAuth } from '../AuthContext';

export default function NavDrawer({ open, onClose, onLogout }) {
  const { user } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const notes = useNotes();
  const labels = useMemo(() => collectLabels(notes), [notes]);
  const here = loc.pathname + loc.search;
  const go = (p) => {
    onClose();
    if (p === loc.pathname + loc.search) return;
    // Let the drawer start closing, then fade through to the new section.
    setTimeout(() => navTransition('fade', () => nav(p)), 220);
  };
  const top = [
    { to: '/', label: 'Notes', icon: <NotesOutlined /> },
    { to: '/?view=reminders', label: 'Reminders', icon: <AlarmOutlined /> },
    { to: '/calendar', label: 'Calendar', icon: <CalendarMonthOutlined /> },
    { to: '/?view=shared', label: 'Shared with me', icon: <PeopleOutline /> },
  ];
  const folders = labels.folders.map((f) => ({
    to: `/?folder=${encodeURIComponent(f.name)}`,
    label: f.name,
    count: f.count,
    icon: <FolderOutlined />,
  }));
  const tags = labels.tags.map((t) => ({
    to: `/?tag=${encodeURIComponent(t.name)}`,
    label: t.name,
    count: t.count,
    icon: <LabelOutlined />,
  }));
  const bottom = [
    { to: '/templates', label: 'Templates', icon: <DashboardCustomizeOutlined /> },
    { to: '/marketplace', label: 'Template marketplace', icon: <StorefrontOutlined /> },
    { to: '/?view=archive', label: 'Archive', icon: <ArchiveOutlined /> },
    { to: '/trash', label: 'Trash', icon: <DeleteOutlined /> },
    ...(user?.is_admin
      ? [
          { to: '/admin/dashboard', label: 'Dashboard', icon: <InsightsOutlined /> },
          { to: '/admin', label: 'Manage users', icon: <AdminPanelSettingsOutlined /> },
        ]
      : []),
    { to: '/settings', label: 'Settings', icon: <SettingsOutlined /> },
  ];
  const item = (i) => (
    <ListItemButton
      key={i.to}
      selected={here === i.to}
      onClick={() => go(i.to)}
      sx={{ '&.Mui-selected, &.Mui-selected:hover': { bgcolor: 'primary.light', color: 'primary.contrastText' } }}
    >
      <ListItemIcon sx={{ color: 'inherit' }}>{i.icon}</ListItemIcon>
      <ListItemText primary={i.label} slotProps={{ primary: { noWrap: true } }} />
      {i.count != null && (
        <Typography variant="caption" color="inherit" sx={{ opacity: 0.7 }}>
          {i.count}
        </Typography>
      )}
    </ListItemButton>
  );
  const sub = (t) => (
    <ListSubheader sx={{ bgcolor: 'transparent', lineHeight: '36px' }} disableSticky>
      {t}
    </ListSubheader>
  );
  return (
    <Drawer open={open} onClose={onClose}>
      <Box sx={{ width: 300, p: 1.5, pt: 'calc(12px + env(safe-area-inset-top))' }} role="navigation">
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
          {top.map(item)}
          {folders.length > 0 && sub('Folders')}
          {folders.map(item)}
          {tags.length > 0 && sub('Labels')}
          {tags.map(item)}
          <Divider sx={{ my: 1 }} />
          {bottom.map(item)}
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
