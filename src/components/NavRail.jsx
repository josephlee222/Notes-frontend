import { useState, useSyncExternalStore } from 'react';
import { Badge, Box, Button, ButtonBase, Drawer, Fab, IconButton, List, Tooltip, Typography, useMediaQuery } from '@mui/material';
import LabelOutlined from '@mui/icons-material/LabelOutlined';
import Close from '@mui/icons-material/Close';
import { useNotes } from '../hooks';
import MenuIcon from '@mui/icons-material/Menu';
import Add from '@mui/icons-material/Add';
import NotesOutlined from '@mui/icons-material/NotesOutlined';
import AlarmOutlined from '@mui/icons-material/AlarmOutlined';
import CalendarMonthOutlined from '@mui/icons-material/CalendarMonthOutlined';
import TaskAltRounded from '@mui/icons-material/TaskAltRounded';
import ArchiveOutlined from '@mui/icons-material/ArchiveOutlined';
import DeleteOutlined from '@mui/icons-material/DeleteOutlined';
import DashboardCustomizeOutlined from '@mui/icons-material/DashboardCustomizeOutlined';
import SettingsOutlined from '@mui/icons-material/SettingsOutlined';
import HubOutlined from '@mui/icons-material/HubOutlined';
import PeopleOutline from '@mui/icons-material/PeopleOutlined';
import { useLocation, useNavigate } from 'react-router-dom';
import { isHere } from './NavDrawer';
import { addLabel, createNote } from '../notes';
import LabelsSection from './LabelsSection';
import EditLabelsDialog from './EditLabelsDialog';
import { navTransition } from '../motion';

export const RAIL_WIDTH = 80;
export const PANEL_WIDTH = 300;
// From this width the Labels panel docks beside the rail and pushes the page over, so the list
// stays in view as you pick labels. It stays open until closed, also after a reload.
export const DOCK_QUERY = '(min-width:1200px)';
const PANEL_KEY = 'notes.labelsPanel';
let panelOpen = localStorage.getItem(PANEL_KEY) === '1';
const panelSubs = new Set();
const setDocked = (v) => {
  panelOpen = v;
  localStorage.setItem(PANEL_KEY, v ? '1' : '0');
  panelSubs.forEach((f) => f());
};
export const useLabelsPanel = () =>
  useSyncExternalStore(
    (f) => {
      panelSubs.add(f);
      return () => panelSubs.delete(f);
    },
    () => panelOpen,
  );

const DESTINATIONS = [
  { to: '/', label: 'Notes', icon: <NotesOutlined /> },
  { to: '/?view=reminders', label: 'Reminders', icon: <AlarmOutlined /> },
  { to: '/?view=shared', label: 'Shared', icon: <PeopleOutline /> },
  { to: '/tasks', label: 'Tasks', icon: <TaskAltRounded /> },
  { to: '/calendar', label: 'Calendar', icon: <CalendarMonthOutlined /> },
  { to: '/graph', label: 'Graph', icon: <HubOutlined /> },
  { to: 'labels', label: 'Labels', icon: <LabelOutlined /> },
  { to: '/?view=archive', label: 'Archive', icon: <ArchiveOutlined /> },
  { to: '/templates', label: 'Templates', icon: <DashboardCustomizeOutlined /> },
  { to: '/trash', label: 'Trash', icon: <DeleteOutlined /> },
];

// Material 3 navigation rail for tablets and desktops.
export default function NavRail({ onMenu, wide }) {
  const loc = useLocation();
  const nav = useNavigate();
  const trashCount = useNotes({ trash: true })?.length || 0;
  const dock = useMediaQuery(DOCK_QUERY);
  const docked = useLabelsPanel();
  const [floating, setFloating] = useState(false);
  const labels = dock ? docked : floating;
  const setLabels = dock ? setDocked : setFloating;
  const [editLabels, setEditLabels] = useState(false);
  const inLabel = new URLSearchParams(loc.search).has('tag');
  const newNote = async () => {
    const tag = new URLSearchParams(loc.search).get('tag');
    const n = await createNote(tag ? { tags: addLabel([], tag) } : {});
    const keep = wide && (loc.pathname === '/' || loc.pathname.startsWith('/note/')) ? loc.search : '';
    nav(`/note/${n.id}${keep}`, { state: { isNew: true, note: n } });
  };
  const panel = (
    <Box role="navigation" aria-label="Labels" sx={{ p: 1.5, pt: 'calc(12px + env(safe-area-inset-top))' }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, pl: 2, pr: 0.5, py: 0.5 }}>
        <Typography variant="h6" sx={{ flex: 1, fontWeight: 600 }}>
          Labels
        </Typography>
        <Button
          size="small"
          onClick={() => {
            if (!dock) setLabels(false);
            setEditLabels(true);
          }}
          sx={{ minHeight: 32, px: 1.5 }}
        >
          Edit
        </Button>
        <IconButton aria-label="Close labels" onClick={() => setLabels(false)}>
          <Close />
        </IconButton>
      </Box>
      <List>
        <LabelsSection
          inPanel
          reserve={180}
          onGo={(to) => {
            if (!dock) setLabels(false);
            if (to === loc.pathname + loc.search) return;
            navTransition('fade', () => nav(to));
          }}
          onEdit={() => {
            if (!dock) setLabels(false);
            setEditLabels(true);
          }}
        />
      </List>
    </Box>
  );
  const dest = (d) => {
    const on = d.to === 'labels' ? labels || inLabel : !(labels && !dock) && isHere(loc, d.to);
    return (
      <ButtonBase
        key={d.to}
        onClick={() => (d.to === 'labels' ? setLabels(!labels) : (!dock && setLabels(false), nav(d.to)))}
        aria-expanded={d.to === 'labels' ? labels : undefined}
        aria-current={on ? 'page' : undefined}
        aria-label={d.to === '/trash' && trashCount ? `Trash, ${trashCount} note${trashCount > 1 ? 's' : ''}` : undefined}
        className="rail-dest"
        sx={{ flexDirection: 'column', gap: 0.5, width: '100%', py: 0.25, borderRadius: '16px' }}
      >
        <Box
          sx={{
            width: 56,
            height: 32,
            borderRadius: '16px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            bgcolor: on ? 'primaryContainer.main' : 'transparent',
            color: on ? 'primaryContainer.contrastText' : 'text.secondary',
            transition: 'background-color 150ms',
          }}
        >
          {d.to === '/trash' && trashCount ? (
            <Badge badgeContent={trashCount} max={99} color="default" sx={{ '& .MuiBadge-badge': { bgcolor: 'text.secondary', color: 'background.paper', fontSize: 10, height: 16, minWidth: 16, px: 0.5 } }}>
              {d.icon}
            </Badge>
          ) : (
            d.icon
          )}
        </Box>
        <Typography variant="caption" sx={{ fontWeight: on ? 600 : 500, color: on ? 'text.primary' : 'text.secondary' }}>
          {d.label}
        </Typography>
      </ButtonBase>
    );
  };
  return (
    <>
    <Box
      component="nav"
      aria-label="Main"
      sx={{
        position: 'fixed',
        left: 0,
        top: 0,
        bottom: 0,
        // Home screen app: size by the whole screen, not by the bottom of the viewport (see viewport.css).
        '@media (display-mode: standalone)': { bottom: 'auto', height: 'var(--app-h)' },
        width: RAIL_WIDTH,
        zIndex: 1100,
        bgcolor: 'surface.main',
        borderRight: 1,
        borderColor: 'divider',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 0.5,
        pt: 'calc(8px + env(safe-area-inset-top))',
        // Never scroll sideways. On short windows it still scrolls up and down, without a
        // scrollbar that would eat into the 80 px and push items out.
        overflowX: 'hidden',
        overflowY: 'auto',
        overscrollBehavior: 'contain',
        scrollbarWidth: 'none',
        '&::-webkit-scrollbar': { display: 'none' },
        '& > *': { flexShrink: 0 },
        // Short screens (phones in landscape): tighter spacing, and the rail scrolls.
        // Laptop-height windows: a little tighter so Settings stays in view without scrolling.
        '@media (max-height: 880px)': { gap: 0, '& .MuiFab-root': { my: 1 }, '& .rail-dest': { gap: 0.25 } },
        '@media (max-height: 480px)': { gap: 0, '& .MuiFab-root': { my: 0.5 } },
      }}
    >
      <IconButton aria-label="Open menu" onClick={onMenu}>
        <MenuIcon />
      </IconButton>
      <Tooltip title="New note" placement="right">
        <Fab color="primary" aria-label="New note" onClick={newNote} sx={{ my: 1.5, boxShadow: 'none' }}>
          <Add />
        </Fab>
      </Tooltip>
      {DESTINATIONS.map(dest)}
      <Box sx={{ flex: 1 }} />
      <Box sx={{ pb: 2, width: '100%' }}>{dest({ to: '/settings', label: 'Settings', icon: <SettingsOutlined /> })}</Box>
    </Box>
      {/* Labels panel beside the rail: docked on computers, a sheet over the page on tablets. */}
      {dock ? (
        labels && (
          <Box
            component="aside"
            sx={{
              position: 'fixed',
              left: RAIL_WIDTH,
              top: 0,
              bottom: 0,
              '@media (display-mode: standalone)': { bottom: 'auto', height: 'var(--app-h)' },
              width: PANEL_WIDTH,
              zIndex: 1050,
              bgcolor: 'surface.main',
              borderRight: 1,
              borderColor: 'divider',
              overflowY: 'auto',
              overscrollBehavior: 'contain',
            }}
          >
            {panel}
          </Box>
        )
      ) : (
        <Drawer
          open={labels}
          onClose={() => setLabels(false)}
          // The panel and its dimmed backdrop start right of the rail, so the rail stays usable.
          sx={{ left: RAIL_WIDTH, '& .MuiDrawer-paper': { left: RAIL_WIDTH, width: 320, maxWidth: `calc(100vw - ${RAIL_WIDTH}px)`, pt: 'env(safe-area-inset-top)' } }}
          slotProps={{ backdrop: { sx: { left: RAIL_WIDTH } } }}
        >
          {panel}
        </Drawer>
      )}
      <EditLabelsDialog open={editLabels} onClose={() => setEditLabels(false)} />
    </>
  );
}
