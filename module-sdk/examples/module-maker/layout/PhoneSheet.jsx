// The properties on a phone: a sheet over the lower half, with the part that they are about still in view above it. It is pulled higher, or down and away.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Box, Button, IconButton, useMediaQuery } from '@mui/material';
import BookmarkAddOutlined from '@mui/icons-material/BookmarkAddOutlined';
import CloseRounded from '@mui/icons-material/CloseRounded';
import ContentCopyOutlined from '@mui/icons-material/ContentCopyOutlined';
import DeleteOutlineRounded from '@mui/icons-material/DeleteOutlineRounded';
import DragIndicatorRounded from '@mui/icons-material/DragIndicatorRounded';
import { isComposing, openMenu, t } from 'notes-kit/react';
import { canRemove, findPart } from '../model/project.js';
import { canStep } from './actions.js';
import { kindName, useDragging, usePlanner } from './Planner.jsx';
import { Properties } from './Properties.jsx';

const HALF = 0.5; // of the page
const WHOLE = 0.9;
const LEAST = 264; // px, so that the first field shows: with the keyboard open, or the phone held sideways, half of the page is less
/** Whether the phone is held sideways: then the sheet is at the side, or nothing of the canvas would be left. */
export const useSideways = () => useMediaQuery('(max-height: 480px) and (min-width: 640px)', { noSsr: true });
export const SIDE = 344; // px
const halfOf = (height) => Math.round(Math.min(Math.max(height * HALF, LEAST), height * WHOLE));

/** open: whether it shows; onClose; onHeight(px): how much of the canvas it covers. */
export function PhoneSheet({ open, onClose, onHeight }) {
  const [tall, setTall] = useState(false);
  const [pulled, setPulled] = useState(null); // px up (negative) or down while it is pulled
  const dragging = useDragging();
  const still = useMediaQuery('(prefers-reduced-motion: reduce)');
  const side = useSideways();
  const start = useRef(0);
  const sheet = useRef(null);
  const { selected, do: act } = usePlanner();
  if (!open && tall) setTall(false); // (next time it is low again)
  useLayoutEffect(() => {
    const tell = () => onHeight(open && !side ? halfOf(innerHeight) : 0);
    tell();
    addEventListener('resize', tell); // (the keyboard comes and goes)
    return () => removeEventListener('resize', tell);
  }, [open, side, onHeight]);
  useEffect(() => void sheet.current?.querySelector('[data-scroll]')?.scrollTo({ top: 0 }), [selected]);

  const onDown = (e) => {
    start.current = e.clientY;
    e.currentTarget.setPointerCapture(e.pointerId);
    setPulled(0);
  };
  const onUp = () => {
    if (pulled == null) return;
    if (Math.abs(pulled) < 6) setTall(!tall);
    else if (pulled < -40) setTall(true);
    else if (pulled > 60) {
      if (tall && pulled < innerHeight * 0.35) setTall(false);
      else onClose();
    }
    setPulled(null);
  };
  const shown = open && !dragging;
  const height = tall ? `${WHOLE * 100}dvh` : `clamp(${HALF * 100}dvh, ${LEAST}px, ${WHOLE * 100}dvh)`;
  return createPortal(
    <Box
      ref={sheet}
      role="dialog"
      aria-modal={false}
      aria-label={t('What can be set')}
      inert={!shown}
      onKeyDown={(e) => e.key === 'Escape' && !isComposing(e) && !e.defaultPrevented && onClose()}
      sx={{
        ...{ position: 'fixed', left: 0, right: 0, bottom: 0, zIndex: 'drawer', display: 'flex', flexDirection: 'column', bgcolor: 'background.paper', borderRadius: '24px 24px 0 0', boxShadow: '0 -2px 16px rgba(0, 0, 0, 0.16)', maxWidth: 640, mx: 'auto' },
        transition: pulled == null && !still ? 'transform 250ms cubic-bezier(0.2, 0, 0, 1), height 250ms cubic-bezier(0.2, 0, 0, 1), visibility 250ms' : 'none',
        visibility: shown ? 'visible' : 'hidden',
        ...(side && { left: 'auto', top: 0, width: SIDE, borderRadius: '24px 0 0 24px' }),
      }}
      style={side ? { transform: shown ? 'none' : 'translateX(105%)' } : { height: `calc(${height} + ${Math.max(-(pulled || 0), 0)}px)`, maxHeight: '92dvh', transform: shown ? `translateY(${Math.max(pulled || 0, 0)}px)` : 'translateY(105%)' }}
    >
      {!side && (
        <Box onPointerDown={onDown} onPointerMove={(e) => pulled != null && setPulled(e.clientY - start.current)} onPointerUp={onUp} onPointerCancel={() => setPulled(null)} sx={{ flex: 'none', height: 28, display: 'grid', placeItems: 'center', touchAction: 'none', cursor: 'grab' }}>
          <Box sx={{ width: 36, height: 4, borderRadius: 2, bgcolor: 'text.disabled' }} />
        </Box>
      )}
      <Box data-scroll sx={{ flex: 1, minHeight: 0, overflowY: 'auto', overscrollBehavior: 'contain' }}>
        <Properties end={<Buttons onClose={onClose} />} foot={<Button startIcon={<BookmarkAddOutlined />} onClick={() => act.keep(selected)} sx={{ alignSelf: 'flex-start', ml: -1 }}>{t('Save as your own part')}</Button>} sx={{ pt: side ? 1 : 0, px: 2 }} />
      </Box>
    </Box>,
    document.body,
  );
}

/** What can be done to the part, beside its name. The handle takes it along, or opens a menu with the steps. */
function Buttons({ onClose }) {
  const { project, selected, select, drag, whatIs, do: act } = usePlanner();
  const at = selected && findPart(project, selected);
  const close = <IconButton size="small" aria-label={t('Close')} onClick={onClose} sx={{ mr: -1 }}><CloseRounded /></IconButton>;
  if (!at) return close;
  const around = at.path.at(-1);
  const menu = (e) =>
    openMenu(
      e,
      [
        { label: t('Move up'), disabled: !canStep(project, selected, -1), onPick: () => act.step(selected, -1) },
        { label: t('Move down'), disabled: !canStep(project, selected, 1), onPick: () => act.step(selected, 1) },
        around && { divider: true },
        around && { label: t('Select what it is in: {part}', { part: kindName(around) }), onPick: () => select(around.name) },
      ].filter(Boolean),
      { label: t('Move') },
    );
  return (
    <Box sx={{ display: 'flex', ml: 'auto', flex: 'none', mr: -1 }}>
      <IconButton size="small" aria-label={t('Move')} aria-haspopup="menu" onPointerDown={(e) => drag.grab(e, whatIs(at.part), { handle: true })} onClick={menu} sx={{ touchAction: 'none' }}><DragIndicatorRounded /></IconButton>
      <IconButton size="small" aria-label={t('Copy')} onClick={() => act.copy(selected)}><ContentCopyOutlined sx={{ fontSize: 22 }} /></IconButton>
      <IconButton size="small" aria-label={t('Delete')} disabled={!canRemove(project, selected)} onClick={() => act.remove(selected, { told: true })}><DeleteOutlineRounded /></IconButton>
      {close}
    </Box>
  );
}
