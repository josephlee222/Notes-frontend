import { useState } from 'react';
import { Box, Divider, Drawer, Fab, IconButton, List, ListItemButton, ListItemIcon, ListItemText, Typography } from '@mui/material';
import MenuOpen from '@mui/icons-material/MenuOpen';
import Add from '@mui/icons-material/Add';
import CloudOffOutlined from '@mui/icons-material/CloudOffOutlined';
import CloudDoneOutlined from '@mui/icons-material/CloudDoneOutlined';
import SyncProblemOutlined from '@mui/icons-material/SyncProblemOutlined';
import CloudUploadOutlined from '@mui/icons-material/CloudUploadOutlined';
import { useLocation, useNavigate } from 'react-router-dom';
import { useNotes } from '../hooks';
import { navTransition, RAIL_EXPAND } from '../motion';
import { useAuth } from '../AuthContext';
import { useSyncSummary } from './SyncIndicator';
import EditLabelsDialog from './EditLabelsDialog';
import LabelsSection from './LabelsSection';
import RailExpand from './RailExpand';
import { isHere, navIcon, navItemsFor, useNewNote } from './navItems';
import { RAIL_WIDTH } from './NavRail';

const MENU_WIDTH = 300;
const EMPHASIZED_DECEL = 'cubic-bezier(0.05, 0.7, 0.1, 1)';
const EMPHASIZED_ACCEL = 'cubic-bezier(0.3, 0, 0.8, 0.15)';

// With a rail, the menu grows out of it (Material 3 expanded navigation rail): the panel is
// revealed from the rail's 80 px outwards, icons stay put in the rail's column and the labels
// fade in beside them. Without a rail (phones) it is a modal drawer sliding in from the edge.
const expandSx = {
  '&[data-rail]': {
    clipPath: `inset(0 calc(100% - ${RAIL_WIDTH}px) 0 0 round 0)`,
    bgcolor: 'surface.main',
    // No elevation tint in dark mode: the panel is a surface colour, and the shadow sets it apart.
    backgroundImage: 'none',
    boxShadow: 'none',
    transition: `clip-path ${RAIL_EXPAND.exit}ms ${EMPHASIZED_ACCEL}, background-color ${RAIL_EXPAND.exit}ms linear, box-shadow ${RAIL_EXPAND.exit}ms linear`,
  },
  '&[data-rail=entering], &[data-rail=entered]': {
    clipPath: 'inset(0 0 0 0 round 0 16px 16px 0)',
    bgcolor: 'surface.scrolled',
    boxShadow: 8,
    transition: `clip-path ${RAIL_EXPAND.enter}ms ${EMPHASIZED_DECEL}, background-color 150ms linear, box-shadow ${RAIL_EXPAND.enter}ms linear`,
  },
  // Text in the menu fades and slides in after the panel starts to open, and leaves first.
  '& .menu-text': { opacity: 0, transform: 'translateX(-8px)', transition: `opacity 100ms linear, transform ${RAIL_EXPAND.exit}ms ${EMPHASIZED_ACCEL}` },
  '&[data-rail=entering] .menu-text, &[data-rail=entered] .menu-text': {
    opacity: 1,
    transform: 'none',
    transition: `opacity 200ms linear 100ms, transform ${RAIL_EXPAND.enter}ms ${EMPHASIZED_DECEL}`,
  },
  '@media (prefers-reduced-motion: reduce)': { '&, & .menu-text': { transition: 'none !important' } },
};

/**
 * The full navigation menu: everything you can go to, each in one place. On tablets and computers
 * it is the rail expanded; on phones, a drawer. The rail itself only carries a few chosen items.
 */
export default function NavMenu({ open, onClose, rail }) {
  const { user } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const trashCount = useNotes({ trash: true })?.length || 0;
  const counts = { trash: trashCount || null };
  const sync = useSyncSummary();
  const newNote = useNewNote();
  const [editLabels, setEditLabels] = useState(false);
  const items = navItemsFor(user);
  const group = (g) => items.filter((i) => i.group === g);
  const openEditLabels = () => {
    onClose();
    setEditLabels(true);
  };
  const go = (p) => {
    onClose();
    if (p === loc.pathname + loc.search) return;
    // Let the menu start closing, then fade through to the new section.
    setTimeout(() => navTransition('fade', () => nav(p)), rail ? RAIL_EXPAND.exit : 220);
  };
  const item = (i) => {
    const count = i.count && counts[i.count];
    return (
      <ListItemButton
        key={i.id}
        selected={isHere(loc, i.to)}
        onClick={() => go(i.to)}
        sx={{
          minHeight: 48,
          pl: 2,
          '&.Mui-selected, &.Mui-selected:hover': { bgcolor: 'primaryContainer.main', color: 'primaryContainer.contrastText' },
        }}
      >
        <ListItemIcon sx={{ color: 'inherit' }}>{navIcon(i)}</ListItemIcon>
        <ListItemText className="menu-text" primary={i.label} sx={{ minWidth: 0 }} slotProps={{ primary: { noWrap: true } }} />
        {count != null && (
          <Typography
            className="menu-text"
            variant="caption"
            color="inherit"
            aria-label={`${count} note${count > 1 ? 's' : ''}`}
            sx={{ opacity: 0.7, ml: 1.5, flexShrink: 0, minWidth: 16, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}
          >
            {count}
          </Typography>
        )}
      </ListItemButton>
    );
  };
  const syncIcon = { offline: <CloudOffOutlined />, unreachable: <CloudOffOutlined />, error: <SyncProblemOutlined />, pending: <CloudUploadOutlined />, synced: <CloudDoneOutlined /> }[sync.kind];
  return (
    <>
      <Drawer
        open={open}
        onClose={onClose}
        slots={rail ? { transition: RailExpand } : undefined}
        slotProps={{ paper: { sx: rail ? expandSx : { bgcolor: 'surface.scrolled', backgroundImage: 'none' } } }}
      >
        <Box sx={{ width: MENU_WIDTH, maxWidth: '100vw', p: 1.5, pt: rail ? 'calc(8px + env(safe-area-inset-top))' : 'calc(12px + env(safe-area-inset-top))' }} role="navigation" aria-label="Menu">
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minHeight: 48, ...(rail ? { ml: 0.5 } : { px: 2, pt: 1.5, pb: 0.5 }) }}>
            {/* Sits exactly over the rail's menu button, so the same spot opens and closes the menu. */}
            {rail && (
              <IconButton aria-label="Close menu" onClick={onClose}>
                <MenuOpen />
              </IconButton>
            )}
            <Box className="menu-text" sx={{ minWidth: 0 }}>
              {/* Beside the rail there is no room for the app name: who you are and the sync state matter more. */}
              {!rail && (
                <Typography sx={{ fontWeight: 600 }} variant="h6">
                  Cloud Notepad
                </Typography>
              )}
              <Typography variant={rail ? 'subtitle2' : 'body2'} color={rail ? 'text.primary' : 'text.secondary'} sx={{ fontWeight: rail ? 600 : undefined }} noWrap>
                {user?.display_name || user?.username}
                {user?.is_admin ? ' · Admin' : ''}
              </Typography>
              {sync.text && (
                <Typography
                  variant="caption"
                  title={sync.detail || undefined}
                  noWrap
                  sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mt: rail ? 0 : 0.75, color: sync.kind === 'error' ? 'error.main' : 'text.secondary', '& svg': { fontSize: 16, flexShrink: 0 } }}
                >
                  {syncIcon}
                  {sync.text}
                </Typography>
              )}
            </Box>
          </Box>
          {rail ? (
            // The rail's New note button, extended. Same left edge and size, so it reads as one button.
            <Fab
              variant="extended"
              color="primary"
              onClick={() => {
                onClose();
                newNote();
              }}
              sx={{ mt: '18px', mb: 1.5, height: 56, borderRadius: '16px', px: 2, gap: 1.5, boxShadow: 'none', textTransform: 'none', fontWeight: 600, fontSize: 15 }}
            >
              <Add />
              <span className="menu-text">New note</span>
            </Fab>
          ) : (
            <Divider sx={{ my: 1 }} />
          )}
          <List disablePadding>{group('main').map(item)}</List>
          <List disablePadding className="menu-text">
            <LabelsSection onGo={go} onEdit={openEditLabels} reserve={(rail ? 800 : 736) + (user?.is_admin ? 48 : 0)} />
          </List>
          <Divider sx={{ my: 1 }} />
          <List disablePadding>{group('more').map(item)}</List>
          <Divider sx={{ my: 1 }} />
          <List disablePadding>{group('app').map(item)}</List>
        </Box>
      </Drawer>
      <EditLabelsDialog open={editLabels} onClose={() => setEditLabels(false)} />
    </>
  );
}
