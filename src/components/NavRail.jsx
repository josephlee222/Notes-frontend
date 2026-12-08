import { Badge, Box, ButtonBase, Fab, IconButton, Tooltip, Typography } from '@mui/material';
import { useNotes } from '../hooks';
import MenuIcon from '@mui/icons-material/Menu';
import Add from '@mui/icons-material/Add';
import NotesOutlined from '@mui/icons-material/NotesOutlined';
import AlarmOutlined from '@mui/icons-material/AlarmOutlined';
import CalendarMonthOutlined from '@mui/icons-material/CalendarMonthOutlined';
import ArchiveOutlined from '@mui/icons-material/ArchiveOutlined';
import DeleteOutlined from '@mui/icons-material/DeleteOutlined';
import DashboardCustomizeOutlined from '@mui/icons-material/DashboardCustomizeOutlined';
import SettingsOutlined from '@mui/icons-material/SettingsOutlined';
import HubOutlined from '@mui/icons-material/HubOutlined';
import { useLocation, useNavigate } from 'react-router-dom';
import { isHere } from './NavDrawer';
import { addLabel, createNote } from '../notes';

export const RAIL_WIDTH = 80;

const DESTINATIONS = [
  { to: '/', label: 'Notes', icon: <NotesOutlined /> },
  { to: '/?view=reminders', label: 'Reminders', icon: <AlarmOutlined /> },
  { to: '/calendar', label: 'Calendar', icon: <CalendarMonthOutlined /> },
  { to: '/graph', label: 'Graph', icon: <HubOutlined /> },
  { to: '/?view=archive', label: 'Archive', icon: <ArchiveOutlined /> },
  { to: '/templates', label: 'Templates', icon: <DashboardCustomizeOutlined /> },
  { to: '/trash', label: 'Trash', icon: <DeleteOutlined /> },
];

// Material 3 navigation rail for tablets and desktops.
export default function NavRail({ onMenu, wide }) {
  const loc = useLocation();
  const nav = useNavigate();
  const trashCount = useNotes({ trash: true })?.length || 0;
  const newNote = async () => {
    const tag = new URLSearchParams(loc.search).get('tag');
    const n = await createNote(tag ? { tags: addLabel([], tag) } : {});
    const keep = wide && (loc.pathname === '/' || loc.pathname.startsWith('/note/')) ? loc.search : '';
    nav(`/note/${n.id}${keep}`, { state: { isNew: true, note: n } });
  };
  const dest = (d) => {
    const on = isHere(loc, d.to);
    return (
      <ButtonBase
        key={d.to}
        onClick={() => nav(d.to)}
        aria-current={on ? 'page' : undefined}
        className="rail-dest"
        aria-label={d.to === '/trash' && trashCount ? `Trash, ${trashCount} note${trashCount > 1 ? 's' : ''}` : undefined}
        sx={{ flexDirection: 'column', gap: 0.5, width: '100%', py: 0.75, borderRadius: '16px' }}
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
    <Box
      component="nav"
      aria-label="Main"
      sx={{
        position: 'fixed',
        left: 0,
        top: 0,
        bottom: 0,
        width: RAIL_WIDTH,
        zIndex: 1100,
        bgcolor: 'surface.main',
        borderRight: 1,
        borderColor: 'divider',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        pt: 'calc(8px + env(safe-area-inset-top))',
        overflow: 'hidden',
        '& > *:not(.rail-list)': { flexShrink: 0 },
        // Shorter windows (iPads in Safari with the toolbar showing): tighter spacing so
        // everything still fits without scrolling.
        '@media (max-height: 800px)': { '& .MuiFab-root': { my: 0.5 }, '& .rail-dest': { py: 0.25 }, '& .rail-list': { gap: 0.25 } },
        '@media (max-height: 480px)': { '& .MuiFab-root': { my: 0.5 }, '& .rail-list': { gap: 0 } },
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
      {/* Only the destinations scroll, so Menu, New note and Settings stay where they are
          even when the window is too short and a lower destination is scrolled into view. */}
      <Box
        className="rail-list"
        sx={{
          flex: '1 1 auto',
          minHeight: 0,
          width: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 0.5,
          overflowX: 'hidden',
          overflowY: 'auto',
          overscrollBehavior: 'contain',
          scrollbarWidth: 'none',
          '&::-webkit-scrollbar': { display: 'none' },
          '& > *': { flexShrink: 0 },
          // Soft edges, so an item scrolled half out of view fades instead of being sliced.
          py: 1,
          maskImage: 'linear-gradient(transparent, #000 8px, #000 calc(100% - 8px), transparent)',
        }}
      >
        {DESTINATIONS.map(dest)}
      </Box>
      <Box sx={{ pt: 0.5, pb: 'calc(16px + env(safe-area-inset-bottom))', width: '100%' }}>
        {dest({ to: '/settings', label: 'Settings', icon: <SettingsOutlined /> })}
      </Box>
    </Box>
  );
}
