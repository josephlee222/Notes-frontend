import { useState } from 'react';
import { Box, ButtonBase, Divider, Drawer, Fab, IconButton, List, ListItemButton, ListItemIcon, ListItemText, Typography } from '@mui/material';
import MenuOpen from '@mui/icons-material/MenuOpen';
import Add from '@mui/icons-material/Add';
import CloudOffOutlined from '@mui/icons-material/CloudOffOutlined';
import CloudDoneOutlined from '@mui/icons-material/CloudDoneOutlined';
import SyncProblemOutlined from '@mui/icons-material/SyncProblemOutlined';
import CloudUploadOutlined from '@mui/icons-material/CloudUploadOutlined';
import { useLocation, useNavigate } from 'react-router-dom';
import { useNotes } from '../hooks';
import { Expand, expandSx, navTransition, TIMING } from '../motion';
import { useAuth } from '../AuthContext';
import { useSyncSummary } from './syncSummary';
import { showFiles } from '../uploads/store';
import { lazyDialog } from '../lazyDialog';

const EditLabelsDialog = lazyDialog(() => import('./EditLabelsDialog'));
import LabelsSection from './LabelsSection';
import { isHere, navIcon, navItemsFor, useNewNote } from './navItems';
import { num, t, tn } from '../i18n';

const MENU_WIDTH = 300;

// A number that waits for the person, and not one that only says how many there are.
const WAITING_SX = { bgcolor: 'accent.main', color: 'accent.contrastText', borderRadius: 999, minWidth: 20, px: 0.75, textAlign: 'center', fontWeight: 600 };

// With a rail, the menu grows out of it (Material 3 expanded navigation rail): the panel is
// revealed from the rail's 80 px outwards, icons stay put in the rail's column and the labels
// fade in beside them. Without a rail (phones) it is a modal drawer sliding in from the edge.
const railSx = {
  bgcolor: 'surface.main',
  // No elevation tint in dark mode: the panel is a surface colour.
  backgroundImage: 'none',
  boxShadow: 'none',
  ...expandSx({ keep: 'var(--rail-w)', open: { bgcolor: 'surface.scrolled' } }),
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
  const counts = { trash: trashCount || null, asks: user?.asks_waiting || null };
  const sync = useSyncSummary();
  const newNote = useNewNote();
  const [editLabels, setEditLabels] = useState(false);
  // Built on first open, then kept (hidden) so later opens only slide it in.
  const [built, setBuilt] = useState(open);
  if (open && !built) setBuilt(true);
  const items = navItemsFor(user);
  const group = (g) => items.filter((i) => i.group === g);
  const openEditLabels = () => {
    onClose();
    setEditLabels(true);
  };
  const go = (p) => {
    onClose();
    if (p === loc.pathname + loc.search) return;
    // Phones: the drawer fades out with the old page. With a rail, the menu folds back into the rail
    // first, so the rail (which stays still during page changes) never shows half a menu.
    if (rail) setTimeout(() => navTransition('fade', () => nav(p)), TIMING.expand.exit);
    else navTransition('fade', () => nav(p));
  };
  const item = (i) => {
    const count = i.count && counts[i.count];
    return (
      <ListItemButton
        key={i.id}
        selected={isHere(loc, i)}
        aria-current={isHere(loc, i) ? 'page' : undefined}
        onClick={() => go(i.to)}
        sx={{
          minHeight: 48,
          pl: 2,
          '&.Mui-selected, &.Mui-selected:hover': { bgcolor: 'primaryContainer.main', color: 'primaryContainer.contrastText' },
        }}
      >
        <ListItemIcon sx={{ color: 'inherit' }}>{navIcon(i)}</ListItemIcon>
        <ListItemText className="expand-text" primary={t(i.label)} sx={{ minWidth: 0 }} slotProps={{ primary: { noWrap: true } }} />
        {count != null && (
          <Typography
            className="expand-text"
            variant="caption"
            color="inherit"
            aria-label={i.count === 'asks' ? t('{n} pending', { n: num(count) }) : tn(count, '{n} note', '{n} notes')}
            sx={{ ml: 1.5, flexShrink: 0, fontVariantNumeric: 'tabular-nums', ...(i.count === 'asks' ? WAITING_SX : { opacity: 0.7, minWidth: 16, textAlign: 'right' }) }}
          >
            {num(count)}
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
        keepMounted={built}
        slots={rail ? { transition: Expand } : undefined}
        slotProps={{ paper: { 'aria-label': t('Menu'), sx: rail ? railSx : { bgcolor: 'surface.scrolled', backgroundImage: 'none' } } }}
      >
        <Box sx={{ width: `calc(${MENU_WIDTH}px + var(--edge-l))`, maxWidth: '100vw', p: 1.5, pl: 'calc(12px + var(--edge-l))', pb: 'calc(12px + env(safe-area-inset-bottom))', pt: rail ? 'calc(8px + env(safe-area-inset-top))' : 'calc(12px + env(safe-area-inset-top))' }} role="navigation" aria-label={t('Menu')}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minHeight: 48, ...(rail ? { ml: 0.5 } : { px: 2, pt: 1.5, pb: 0.5 }) }}>
            {/* Sits exactly over the rail's menu button, so the same spot opens and closes the menu. */}
            {rail && (
              <IconButton aria-label={t('Close menu')} onClick={onClose}>
                <MenuOpen />
              </IconButton>
            )}
            <Box className="expand-text" sx={{ minWidth: 0 }}>
              {/* Beside the rail there is no room for the app name: who you are and the sync state matter more. */}
              {!rail && (
                <Typography sx={{ fontWeight: 600 }} variant="h6">
                  Cloud Notepad
                </Typography>
              )}
              <Typography variant={rail ? 'subtitle2' : 'body2'} sx={{ fontWeight: rail ? 600 : undefined }} noWrap>
                {user?.display_name || user?.username}
                {user?.is_admin ? ` · ${t('Admin')}` : ''}
              </Typography>
              {/* With files waiting it is a button: 40 px to tap, in the place of the line of text. */}
              {sync.text && (
                <Typography
                  variant="caption"
                  title={sync.detail || undefined}
                  noWrap
                  {...(sync.files && {
                    component: ButtonBase,
                    onClick: () => {
                      onClose();
                      showFiles();
                    },
                  })}
                  sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mt: rail ? 0 : 0.75, color: sync.kind === 'error' ? 'error.main' : 'text.secondary', '& svg': { fontSize: 16, flexShrink: 0 }, ...(sync.files && { py: '11px', mt: rail ? '-11px' : '-5px', mb: '-11px' }) }}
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
              sx={{ mt: '18px', mb: 1.5, height: 56, borderRadius: '16px', px: 2, gap: 1.5, boxShadow: 'none', textTransform: 'none', fontWeight: 600, fontSize: '0.9375rem' }}
            >
              <Add />
              <span className="expand-text">{t('New note')}</span>
            </Fab>
          ) : (
            <Divider sx={{ my: 1 }} />
          )}
          <List component="div" disablePadding>{group('main').map(item)}</List>
          <List component="div" disablePadding className="expand-text">
            <LabelsSection onGo={go} onEdit={openEditLabels} reserve={(rail ? 800 : 736) + (user?.is_admin ? 48 : 0)} />
          </List>
          <Divider sx={{ my: 1 }} />
          <List component="div" disablePadding>{group('more').map(item)}</List>
          <Divider sx={{ my: 1 }} />
          <List component="div" disablePadding>{group('app').map(item)}</List>
        </Box>
      </Drawer>
      <EditLabelsDialog open={editLabels} onClose={() => setEditLabels(false)} />
    </>
  );
}
