// What follows the mouse or the finger while a part is dragged: its icon and its words.
import { useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Box } from '@mui/material';
import { Icon } from 'notes-kit/react';
import { useDragging, usePlanner } from './Planner.jsx';

export function Ghost() {
  const dragging = useDragging();
  return dragging && createPortal(<Chip {...dragging.what} />, document.body);
}
function Chip({ label, icon }) {
  const { drag } = usePlanner();
  const chip = useRef(null);
  const touch = matchMedia('(pointer: coarse)').matches;
  // (Not through React: it moves with every frame. Over a finger, which would hide it.)
  useLayoutEffect(() => drag.onMove((x, y) => (chip.current.style.transform = `translate(${x + (touch ? -24 : 12)}px, ${y + (touch ? -68 : 12)}px)`)), [drag, touch]);
  return (
    <Box
      ref={chip}
      aria-hidden
      sx={{ position: 'fixed', left: 0, top: 0, zIndex: 'tooltip', transform: 'translate(-500px, 0)', pointerEvents: 'none', display: 'flex', alignItems: 'center', gap: 1, height: 40, maxWidth: 220, px: 1.5, borderRadius: '12px', bgcolor: 'background.paper', color: 'text.primary', boxShadow: (theme) => `${theme.shadows[6]}${theme.palette.mode === 'dark' ? ', 0 0 0 1px rgba(255, 255, 255, 0.2)' : ''}`, fontSize: '0.875rem', fontWeight: 600 }}
    >
      <Icon of={icon} sx={{ fontSize: 20, color: 'text.secondary' }} />
      <Box component="span" sx={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{label}</Box>
    </Box>
  );
}
