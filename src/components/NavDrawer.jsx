import { useMemo, useState } from 'react';
import { Box, Divider, Drawer, List, ListItemButton, ListItemIcon, ListItemText, ListSubheader, Typography } from '@mui/material';
import NotesOutlined from '@mui/icons-material/NotesOutlined';
import AdminPanelSettingsOutlined from '@mui/icons-material/AdminPanelSettingsOutlined';
import SettingsOutlined from '@mui/icons-material/SettingsOutlined';
import AlarmOutlined from '@mui/icons-material/AlarmOutlined';
import DeleteOutlined from '@mui/icons-material/DeleteOutlined';
import LabelOutlined from '@mui/icons-material/LabelOutlined';
import EditOutlined from '@mui/icons-material/EditOutlined';
import HubOutlined from '@mui/icons-material/HubOutlined';
import ExpandMore from '@mui/icons-material/ExpandMore';
import ExpandLess from '@mui/icons-material/ExpandLess';
import PeopleOutline from '@mui/icons-material/PeopleOutlined';
import ArchiveOutlined from '@mui/icons-material/ArchiveOutlined';
import DashboardCustomizeOutlined from '@mui/icons-material/DashboardCustomizeOutlined';
import CalendarMonthOutlined from '@mui/icons-material/CalendarMonthOutlined';
import CloudOffOutlined from '@mui/icons-material/CloudOffOutlined';
import CloudDoneOutlined from '@mui/icons-material/CloudDoneOutlined';
import SyncProblemOutlined from '@mui/icons-material/SyncProblemOutlined';
import CloudUploadOutlined from '@mui/icons-material/CloudUploadOutlined';
import { useLocation, useNavigate } from 'react-router-dom';
import { useNotes } from '../hooks';
import { collectLabels, labelKey } from '../notes';
import { navTransition } from '../motion';
import { useAuth } from '../AuthContext';
import { useSyncSummary } from './SyncIndicator';
import EditLabelsDialog from './EditLabelsDialog';

const COLLAPSE_AT = 5;

export function isHere(loc, to) {
  const [path, query = ''] = to.split('?');
  // An open note (two-pane layout) keeps the list it was opened from highlighted.
  const pathname = loc.pathname.startsWith('/note/') ? '/' : loc.pathname;
  loc = { ...loc, pathname };
  if (path !== loc.pathname && !(path === '/admin' && loc.pathname.startsWith('/admin')) && !(path === '/templates' && loc.pathname === '/marketplace')) return false;
  const want = new URLSearchParams(query);
  const have = new URLSearchParams(loc.search);
  for (const k of ['view', 'tag']) {
    if (labelKey(want.get(k)) !== labelKey(have.get(k))) return false;
  }
  return true;
}

export default function NavDrawer({ open, onClose }) {
  const { user } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const notes = useNotes();
  const trashCount = useNotes({ trash: true })?.length || 0;
  const labels = useMemo(() => collectLabels(notes), [notes]);
  const sync = useSyncSummary();
  const [showAll, setShowAll] = useState(() => localStorage.getItem('notes.drawer.allLabels') === '1');
  const [editLabels, setEditLabels] = useState(false);
  const openEditLabels = () => {
    onClose();
    setEditLabels(true);
  };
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
    { to: '/graph', label: 'Graph', icon: <HubOutlined /> },
    { to: '/?view=shared', label: 'Shared with me', icon: <PeopleOutline /> },
  ];
  const tags = labels.tags.map((t) => ({
    to: `/?tag=${encodeURIComponent(t.name)}`,
    label: t.leaf,
    depth: t.depth,
    count: t.count || null,
    icon: <LabelOutlined />,
  }));
  const collapsible = tags.length > COLLAPSE_AT + 1;
  const shownTags = collapsible && !showAll ? tags.slice(0, COLLAPSE_AT) : tags;
  const bottom = [
    { to: '/?view=archive', label: 'Archive', icon: <ArchiveOutlined /> },
    { to: '/trash', label: 'Trash', icon: <DeleteOutlined />, count: trashCount || null },
    { to: '/templates', label: 'Templates', icon: <DashboardCustomizeOutlined /> },
    ...(user?.is_admin ? [{ to: '/admin', label: 'Admin', icon: <AdminPanelSettingsOutlined /> }] : []),
    { to: '/settings', label: 'Settings', icon: <SettingsOutlined /> },
  ];
  const item = (i) => (
    <ListItemButton
      key={i.to}
      selected={isHere(loc, i.to)}
      onClick={() => go(i.to)}
      sx={{
        minHeight: 48,
        pl: 2 + (i.depth || 0) * 2.5,
        '&.Mui-selected, &.Mui-selected:hover': { bgcolor: 'primaryContainer.main', color: 'primaryContainer.contrastText' },
      }}
    >
      <ListItemIcon sx={{ color: 'inherit' }}>{i.icon}</ListItemIcon>
      <ListItemText primary={i.label} sx={{ minWidth: 0 }} slotProps={{ primary: { noWrap: true } }} />
      {i.count != null && (
        <Typography variant="caption" color="inherit" sx={{ opacity: 0.7, ml: 1.5, flexShrink: 0, minWidth: 16, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
          {i.count}
        </Typography>
      )}
    </ListItemButton>
  );
  const syncIcon = { offline: <CloudOffOutlined />, error: <SyncProblemOutlined />, pending: <CloudUploadOutlined />, synced: <CloudDoneOutlined /> }[sync.kind];
  return (
    <>
      <Drawer open={open} onClose={onClose}>
        <Box sx={{ width: 300, p: 1.5, pt: 'calc(12px + env(safe-area-inset-top))' }} role="navigation">
          <Box sx={{ px: 2, py: 1.5 }}>
            <Typography sx={{ fontWeight: 600 }} variant="h6">
              Cloud Notepad
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {user?.display_name || user?.username}
              {user?.is_admin ? ' · Admin' : ''}
            </Typography>
            {sync.text && (
              <Typography
                variant="caption"
                sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mt: 0.75, color: sync.kind === 'error' ? 'error.main' : 'text.secondary', '& svg': { fontSize: 16 } }}
              >
                {syncIcon}
                {sync.text}
              </Typography>
            )}
          </Box>
          <Divider sx={{ mb: 1 }} />
          <List>
            {top.map(item)}
            <ListSubheader sx={{ bgcolor: 'transparent', lineHeight: '40px' }} disableSticky>
              Labels
            </ListSubheader>
            {shownTags.map(item)}
            {collapsible && (
              <ListItemButton
                sx={{ minHeight: 48 }}
                onClick={() => {
                  localStorage.setItem('notes.drawer.allLabels', showAll ? '0' : '1');
                  setShowAll(!showAll);
                }}
              >
                <ListItemIcon>{showAll ? <ExpandLess /> : <ExpandMore />}</ListItemIcon>
                <ListItemText primary={showAll ? 'Show fewer' : `Show ${tags.length - COLLAPSE_AT} more`} />
              </ListItemButton>
            )}
            <ListItemButton sx={{ minHeight: 48 }} onClick={openEditLabels}>
              <ListItemIcon>
                <EditOutlined />
              </ListItemIcon>
              <ListItemText primary={tags.length ? 'Edit labels' : 'Create a label'} />
            </ListItemButton>
            <Divider sx={{ my: 1 }} />
            {bottom.map(item)}
          </List>
        </Box>
      </Drawer>
      <EditLabelsDialog open={editLabels} onClose={() => setEditLabels(false)} labels={labels.tags} />
    </>
  );
}
