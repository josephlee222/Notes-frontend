import { useEffect, useState } from 'react';
import { Badge, Box, Button, ButtonBase, Drawer, Fab, IconButton, List, Tooltip, Typography, useMediaQuery } from '@mui/material';
import Close from '@mui/icons-material/Close';
import MenuIcon from '@mui/icons-material/Menu';
import Add from '@mui/icons-material/Add';
import { useLocation, useNavigate } from 'react-router-dom';
import { useNotes } from '../hooks';
import { useAppearance } from '../appearance';
import { useAuth } from '../AuthContext';
import LabelsSection from './LabelsSection';
import { DUR, EASE, Expand, expandSx, layoutTransition, navTransition, transition } from '../motion';
import { isHere, navIcon, useNewNote, useRailItems } from './navItems';
import { usePresence } from './usePresence';
import { lazyDialog } from '../lazyDialog';
import { isDocked, setDocked, useLabelsPanel } from './labelsPanel';
import { language, num, t, tn } from '../i18n';
// Fetched when first opened.
const EditLabelsDialog = lazyDialog(() => import('./EditLabelsDialog'));

// (The rail's width is --rail-w, in viewport.css.)
export const PANEL_WIDTH = 300;
// From this width the Labels panel docks beside the rail and pushes the page over, so the list
// stays in view as you pick labels. It stays open until closed, also after a reload.
export const DOCK_QUERY = '(min-width:1200px)';

// Windows this short (phones in landscape) get an icon-only rail, with names in tooltips.
const COMPACT_QUERY = '(max-height:560px)';

// Material 3 navigation rail for tablets and desktops.
// It carries only the destinations chosen in Settings (5 by default); the menu button expands it
// into the full menu (NavMenu), which holds everything else.
export default function NavRail({ onMenu, menuOpen }) {
  const loc = useLocation();
  const nav = useNavigate();
  const { user } = useAuth();
  const [items] = useRailItems(user);
  // Places added or removed while the rail is showing (a module switched on or off) grow and shrink.
  const shown = usePresence(items, DUR.short4);
  const newNote = useNewNote();
  const trashCount = useNotes({ trash: true })?.length || 0;
  const dock = useMediaQuery(DOCK_QUERY);
  const compact = useMediaQuery(COMPACT_QUERY);
  // As large as "Reminders" can be, the widest word: the rail keeps its width when the text is larger. (The menu's words grow in full.)
  const { font } = useAppearance();
  const word = font === 'opendyslexic' ? { fontSize: 'min(0.6875rem, 11px)', letterSpacing: '-0.08em' } : { fontSize: `min(0.75rem, ${font === 'literata' || language() === 'ja' ? 12.5 : 14}px)` };
  const docked = useLabelsPanel();
  const [floating, setFloating] = useState(false);
  const labels = dock ? docked : floating;
  // The docked panel pushes the page over: one view transition moves the page as a picture and
  // reveals the panel from the rail, instead of relaying out the page on every frame.
  const setLabels = dock
    ? (v) => v !== isDocked() && layoutTransition('panel', () => setDocked(v), [['main', '#app-main'], ['labels-panel', '#labels-panel']])
    : setFloating;
  const [editLabels, setEditLabels] = useState(false);
  const inLabel = new URLSearchParams(loc.search).has('tag');
  // Taking Labels off the rail also closes its panel, which would otherwise have no close button.
  const hasLabels = items.some((i) => i.id === 'labels');
  useEffect(() => {
    if (!hasLabels && isDocked()) setDocked(false);
  }, [hasLabels]);
  const panel = (
    <Box role="navigation" aria-label={t('Labels')} sx={{ p: 1.5, pt: 'calc(12px + env(safe-area-inset-top))', pb: 'calc(12px + env(safe-area-inset-bottom))' }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, pl: 2, pr: 0.5, py: 0.5 }}>
        <Typography variant="h6" sx={{ flex: 1, fontWeight: 600 }}>
          {t('Labels')}
        </Typography>
        <Button
          size="small"
          onClick={() => {
            if (!dock) setLabels(false);
            setEditLabels(true);
          }}
          sx={{ minHeight: 32, px: 1.5 }}
        >
          {t('Edit')}
        </Button>
        <IconButton aria-label={t('Close labels')} onClick={() => setLabels(false)}>
          <Close />
        </IconButton>
      </Box>
      <List component="div">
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
    const isLabels = d.id === 'labels';
    const on = isLabels ? labels || inLabel : !(labels && !dock) && isHere(loc, d);
    const asks = d.count === 'asks';
    const count = (asks ? user?.asks_waiting : d.count && trashCount) || 0;
    const name = t(d.label);
    const button = (
      <ButtonBase
        key={d.id}
        onClick={() => {
          if (isLabels) return setLabels(!labels);
          if (!dock) setLabels(false);
          if (!isHere(loc, d)) navTransition('fade', () => nav(d.to));
        }}
        aria-expanded={isLabels ? labels : undefined}
        aria-current={on ? 'page' : undefined}
        aria-label={!count ? name : asks ? t('{name}, {n} pending', { name, n: num(count) }) : tn(count, '{name}, {n} note', '{name}, {n} notes', { name })}
        className="rail-dest"
        sx={{
          flexDirection: 'column',
          gap: 0.5,
          width: '100%',
          py: compact ? 0.25 : 0.5,
          borderRadius: '16px',
          '--focus-offset': '-2px', // (the rail cuts off what is outside)
          '&:hover .rail-pill::after, &.Mui-focusVisible .rail-pill::after': { opacity: 1 },
        }}
      >
        <Box
          className="rail-pill"
          sx={{
            position: 'relative',
            width: 56,
            height: 32,
            borderRadius: '16px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: on ? 'primaryContainer.contrastText' : 'text.secondary',
            transition: transition('color', DUR.short3, EASE.linear),
            // Active indicator: grows out from the icon's centre (Material 3), instead of popping in.
            '&::before, &::after': { content: '""', position: 'absolute', inset: 0, borderRadius: 'inherit' },
            '&::before': {
              bgcolor: 'primaryContainer.main',
              opacity: on ? 1 : 0,
              transform: on ? 'none' : 'scaleX(0.4)',
              transition: on
                ? `${transition('transform', DUR.medium3, EASE.emphasizedDecelerate)}, ${transition('opacity', DUR.short2, EASE.linear)}`
                : `${transition('transform', DUR.short3, EASE.emphasizedAccelerate)}, ${transition('opacity', DUR.short3, EASE.linear)}`,
            },
            // Hover and focus state layer, on the pill only.
            '&::after': { bgcolor: 'action.hover', opacity: 0, transition: transition('opacity', DUR.short3, EASE.linear) },
            '& > *': { position: 'relative', zIndex: 1 },
            '@media (prefers-reduced-motion: reduce)': { '&::before': { transition: 'none' } },
          }}
        >
          {count ? (
            <Badge badgeContent={count} max={99} color={asks ? 'accent' : 'default'} sx={{ '& .MuiBadge-badge': { ...(!asks && { bgcolor: 'text.secondary', color: 'background.paper' }), fontSize: 10, height: 16, minWidth: 16, px: 0.5 } }}>
              {navIcon(d)}
            </Badge>
          ) : (
            navIcon(d)
          )}
        </Box>
        {!compact && (
          <Typography variant="caption" aria-hidden sx={{ ...word, fontWeight: on ? 600 : 500, color: on ? 'text.primary' : 'text.secondary', transition: transition('color', DUR.short3, EASE.linear), maxWidth: 78 }} noWrap>
            {d.short ? t(d.short) : name}
          </Typography>
        )}
      </ButtonBase>
    );
    return compact ? (
      <Tooltip key={d.id} title={name} placement="right">
        {button}
      </Tooltip>
    ) : (
      button
    );
  };
  return (
    <>
    <Box
      component="nav"
      aria-label={t('Main')}
      sx={{
        position: 'fixed',
        left: 0,
        top: 0,
        bottom: 0,
        // Home screen app: size by the whole screen, not by the bottom of the viewport (see viewport.css).
        '@media (display-mode: standalone)': { bottom: 'auto', height: 'var(--app-h)' },
        width: 'var(--rail-w)',
        pl: 'var(--edge-l)',
        zIndex: 1100,
        // Stays still while pages change (see motion.css).
        viewTransitionName: 'rail',
        bgcolor: 'surface.main',
        borderRight: 1,
        borderColor: 'divider',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: compact ? 0.5 : 0.75,
        '--rail-gap': compact ? '4px' : '6px',
        pt: 'calc(8px + env(safe-area-inset-top))',
        pb: 2,
        // Never scroll sideways. On short windows it still scrolls up and down, without a
        // scrollbar that would eat into the 80 px and push items out.
        overflowX: 'hidden',
        overflowY: 'auto',
        overscrollBehavior: 'contain',
        scrollbarWidth: 'none',
        '&::-webkit-scrollbar': { display: 'none' },
        '& > *': { flexShrink: 0 },
        // Short windows: a smaller New note button so the rail fits without scrolling.
        '@media (max-height:560px)': { '& .MuiFab-root': { my: 0.5, width: 48, height: 48, borderRadius: '14px' } },
      }}
    >
      <IconButton aria-label={t('Open menu')} aria-expanded={!!menuOpen} aria-haspopup="true" onClick={onMenu}>
        <MenuIcon />
      </IconButton>
      <Tooltip title={t('New note')} placement="right">
        <Fab color="primary" aria-label={t('New note')} onClick={newNote} sx={{ my: 1.5, boxShadow: 'none' }}>
          <Add />
        </Fab>
      </Tooltip>
      {shown.map(([d, phase]) => (
        <Box key={d.id} className={phase ? `rail-${phase}` : undefined} sx={{ width: '100%' }} inert={phase === 'leave' || undefined}>
          {dest(d)}
        </Box>
      ))}
    </Box>
      {/* Labels panel beside the rail: docked on computers, a sheet over the page on tablets. */}
      {dock ? (
        labels && (
          <Box
            component="aside"
            id="labels-panel"
            sx={{
              position: 'fixed',
              left: 'var(--rail-w)',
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
          // The panel and its dimmed backdrop start right of the rail, so the rail stays usable,
          // and the panel unfolds from the rail's edge rather than sliding in across it.
          sx={{ left: 'var(--rail-w)', '& .MuiDrawer-paper': { left: 'var(--rail-w)', width: 320, maxWidth: 'calc(100vw - var(--rail-w))' } }}
          slots={{ transition: Expand }}
          slotProps={{ backdrop: { sx: { left: 'var(--rail-w)' } }, paper: { 'aria-label': t('Labels'), sx: expandSx() } }}
        >
          {panel}
        </Drawer>
      )}
      <EditLabelsDialog open={editLabels} onClose={() => setEditLabels(false)} />
    </>
  );
}
