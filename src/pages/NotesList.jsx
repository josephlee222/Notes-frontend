import { memo, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { getPref, usePref } from '../prefs';
import { Box, Button, Card, CardActionArea, CardContent, Fab, IconButton, InputBase, Stack, Typography } from '@mui/material';
import Add from '@mui/icons-material/Add';
import SearchIcon from '@mui/icons-material/Search';
import Close from '@mui/icons-material/Close';
import TouchAppOutlined from '@mui/icons-material/TouchAppOutlined';
import PublicOutlined from '@mui/icons-material/PublicOutlined';
import NotebookDialog from '../components/NotebookDialog';
import PushPin from '@mui/icons-material/PushPin';
import StickyNote2Outlined from '@mui/icons-material/StickyNote2Outlined';
import AlarmOutlined from '@mui/icons-material/AlarmOutlined';
import { Chip, Skeleton } from '@mui/material';
import DeleteOutlined from '@mui/icons-material/DeleteOutlined';
import PushPinOutlined from '@mui/icons-material/PushPinOutlined';
import { DUR, EASE, navTransition, noteVtProps, reducedMotion, transition, useEnterClass, useMotionNav, useTransitionHold } from '../motion';
import { useShell } from '../components/shell';
import { deleteNote, restoreNote, updateNote } from '../notes';
import { useNavigate, useSearchParams } from 'react-router-dom';
import SyncIndicator, { useSyncSummary } from '../components/SyncIndicator';
import { friendlyDate } from '../format';
import { useNotes, useOnline, useSyncState } from '../hooks';
import { getMeta } from '../db';
import { sync } from '../sync';
import Refresh from '@mui/icons-material/Refresh';
import CloudOffOutlined from '@mui/icons-material/CloudOffOutlined';
import { createNote, noteColor } from '../notes';
import { useTheme } from '@mui/material/styles';
import ArchiveOutlined from '@mui/icons-material/ArchiveOutlined';
import UnarchiveOutlined from '@mui/icons-material/UnarchiveOutlined';
import LockOutlined from '@mui/icons-material/LockOutlined';
import PeopleOutline from '@mui/icons-material/PeopleOutlined';
import ChatBubbleOutlineRounded from '@mui/icons-material/ChatBubbleOutlineRounded';
import AttachFileRounded from '@mui/icons-material/AttachFileRounded';
import { attachmentsIn } from '../components/Attachment';
import SmartToyOutlined from '@mui/icons-material/SmartToyOutlined';
import SortIcon from '@mui/icons-material/Sort';
import { ListItemIcon, Menu, MenuItem } from '@mui/material';
import Check from '@mui/icons-material/Check';
import MenuIcon from '@mui/icons-material/Menu';
import MoreVert from '@mui/icons-material/MoreVert';
import CheckBox from '@mui/icons-material/CheckBox';
import CheckBoxOutlineBlank from '@mui/icons-material/CheckBoxOutlineBlank';
import { Avatar, Divider, Portal } from '@mui/material';
import ManageAccountsOutlined from '@mui/icons-material/ManageAccountsOutlined';
import SettingsOutlined from '@mui/icons-material/SettingsOutlined';
import LogoutOutlined from '@mui/icons-material/LogoutOutlined';
import { useScrolled } from '../components/TopBar';
import { scrollYOf, usePane, useScroller } from '../components/pane';
import { imageSize, isOwnUpload, sized } from '../media';
import Picture from '../components/Picture';
import Masonry from '../components/Masonry';
import { useProgressiveCount } from '../components/masonryLayout';
import { buildLabelTree, colorOf, useLabelPrefs } from '../labels';
import Page from '../components/Page';
import SearchFilters, { hasFilters, matchesFilters, NO_FILTERS } from '../components/SearchFilters';
import { ColorDot } from '../components/LabelsSection';
import { useAuth } from '../AuthContext';
import { LabelsDialog } from '../components/NoteDialogs';
import { toggleTask } from '../components/Markdown';
import { previewLines } from '../preview';
import { useBackToClose } from '../backstack';
import { addLabel, hasLabel, labelKey } from '../notes';
import { Api } from '../api';
import { AppBar, Toolbar, Tooltip, useMediaQuery } from '@mui/material';
import PaletteOutlined from '@mui/icons-material/PaletteOutlined';
import LabelOutlined from '@mui/icons-material/LabelOutlined';
import SelectAll from '@mui/icons-material/SelectAll';
import { ColorDialog } from '../components/MediaDialogs';
import { NOTE_COLORS } from '../notes';

const SWIPE_AT = 0.35;

function escapeRe(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function Highlight({ text, q }) {
  if (!q) return text;
  const terms = q.split(/\s+/).filter(Boolean).map(escapeRe);
  if (!terms.length) return text;
  const re = new RegExp(`(${terms.join('|')})`, 'ig');
  return text.split(re).map((part, i) =>
    i % 2 ? (
      <Box component="mark" key={i} sx={{ bgcolor: '#FFE082', color: '#1f1a00', borderRadius: '3px', px: 0.25 }}>
        {part}
      </Box>
    ) : (
      part
    ),
  );
}

// While searching, start the preview a line before the first line that matches.
function matchLines(lines, q) {
  if (!q) return lines;
  const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
  const i = lines.findIndex((l) => l.text && terms.some((t) => l.text.toLowerCase().includes(t)));
  const from = i > 1 ? i - 1 : 0;
  return lines.slice(from, from + 8).filter((l, k, a) => !(l.type === 'gap' && (k === 0 || k === a.length - 1)));
}

// When searching, show the part of the line around the first match.
function snippet(text, q) {
  if (!q) return text;
  const first = q.split(/\s+/).filter(Boolean)[0];
  const i = first ? text.toLowerCase().indexOf(first.toLowerCase()) : -1;
  return i > 60 ? '…' + text.slice(i - 40) : text;
}

function firstImage(md) {
  const re = /!\[[^\]]*]\(([^)\s]+)/g;
  let m;
  while ((m = re.exec(md || ''))) if (!/\.(webm|ogg|oga|mp3|m4a|wav|aac|opus)(\?|#|$)/i.test(m[1])) return m[1];
  return null;
}


// Material 3 assist chips for metadata: outlined, with an icon.
const metaChip = { height: 24, fontSize: 12, borderColor: 'divider', bgcolor: 'transparent', '& .MuiChip-icon': { fontSize: 14, ml: '6px' } };

// The lowercase text search looks through, built once per version of a note.
const haystacks = new WeakMap();
function searchText(n) {
  let h = haystacks.get(n);
  if (h == null) {
    h = `${n.title}\n${n.locked ? '' : n.content}\n${(n.tags || []).join(' ')}\n${n.locked ? '' : n.ocr_text || ''}`.toLowerCase();
    haystacks.set(n, h);
  }
  return h;
}

// What a card shows from a note's text, worked out once per version of the note (notes are replaced,
// never changed in place, so the note object itself is the key).
const parsed = new WeakMap();
function cardParts(note, q, tickedToBottom) {
  if (note.locked) return { img: null, lines: [], files: 0 };
  let p = parsed.get(note);
  if (!p || p.ticked !== tickedToBottom) {
    p = { ticked: tickedToBottom, img: firstImage(note.content), files: attachmentsIn(note.content).length, short: null, long: null };
    parsed.set(note, p);
  }
  // Searching shows lines near the first match, so it needs more of the note.
  const key = q ? 'long' : 'short';
  p[key] ||= previewLines(note.content, q ? 40 : 8, tickedToBottom);
  return { img: p.img, files: p.files, lines: matchLines(p[key], q) };
}

// A card's likely height in px, from its data only (Masonry places cards with it before they're drawn).
// A picture counts by its shape, at a typical column width.
const estimates = new WeakMap();
function estimateCard(note) {
  let h = estimates.get(note);
  if (h == null) estimates.set(note, (h = measureCard(note)));
  return h;
}
function measureCard(note) {
  const { img, lines, files } = cardParts(note, '', getPref('tickedToBottom'));
  let h = 32 + (note.title ? 26 : 0) + lines.length * 21;
  if (img) {
    const size = imageSize(img, note.image_sizes);
    h += size ? Math.min(400, (220 * size[1]) / size[0]) : 160;
  }
  if ((note.tags || []).length || note.reminder_at || files) h += 30;
  return h;
}

/**
 * A note in a list. Callbacks get the note as an argument (onClick(note), onLongPress(note),
 * onSwipe(action, note), onToggleTask(offset, note)), so a list can pass the same functions to every
 * card and a card only re-renders when its own note or state changes.
 */
export const NoteCard = memo(function NoteCard({ note, onClick, onSwipe, q, archiveView, selecting, selected, onLongPress, active, onToggleTask, openLabel, caption, tickedToBottom = getPref('tickedToBottom') }) {
  // Inside a label view, chips show only the part below the open label, and the open label itself is left out.
  const openLo = (openLabel || '').toLowerCase();
  const cardLabels = (note.tags || [])
    .map((t) => {
      const lo = t.toLowerCase();
      if (openLo && lo === openLo) return null;
      const rest = openLo && lo.startsWith(openLo + '/') ? t.slice(openLo.length + 1) : t;
      return [t, rest.split('/').join(' › ')];
    })
    .filter(Boolean);
  const theme = useTheme();
  const labelColors = useLabelPrefs().colors;
  const locked = note.locked;
  // Previews keep the note's shape; while searching they start near the first matching line.
  const { img, lines, files } = cardParts(note, q, tickedToBottom);
  const canTick = !selecting && !!onToggleTask && note.permission !== 'view';
  const tint = noteColor(note.color, theme.palette.mode);
  const ref = useRef(null);
  const drag = useRef(null);
  const wrapRef = useRef(null);
  // Swiping moves the card with direct style writes (no React render per finger move); React state
  // only changes when the swipe starts, changes side, or ends.
  const dxRef = useRef(0);
  const [side, setSide] = useState(0); // 1 pin side, -1 archive side, 0 not swiping
  const sideRef = useRef(0);
  const setDx = (x, settle) => {
    dxRef.current = x;
    const el = ref.current;
    if (!el) return;
    el.style.transition = settle && !reducedMotion() ? transition('transform', DUR.short4, EASE.emphasized) + ', ' + transition('opacity', 180, EASE.linear) : 'none';
    el.style.transform = x ? `translateX(${x}px)` : '';
    const w = el.offsetWidth || 200;
    wrapRef.current?.style.setProperty('--swipe', String(Math.min(1, Math.abs(x) / (w * SWIPE_AT))));
    const sd = Math.sign(x);
    if (sd !== sideRef.current && (sd || !settle)) {
      sideRef.current = sd;
      setSide(sd);
    }
  };
  const endSwipe = () => {
    sideRef.current = 0;
    setSide(0);
  };

  const pressTimer = useRef(null);
  // Set once a long press has selected the card during this press. The click that follows when
  // the finger lifts is then swallowed, however long the hold was. Cleared on the next press.
  const longPressed = useRef(false);
  const pressType = useRef('mouse');
  const onClickCapture = (e) => {
    if (!longPressed.current) return;
    longPressed.current = false;
    e.stopPropagation();
    e.preventDefault();
  };
  const onContextMenu = (e) => {
    e.preventDefault();
    // Android also sends contextmenu during a long hold; only the first trigger of a press counts.
    if (longPressed.current) return;
    if (pressType.current !== 'mouse') longPressed.current = true;
    onLongPress(note);
  };
  const onPointerDown = (e) => {
    longPressed.current = false;
    pressType.current = e.pointerType;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    drag.current = { x: e.clientX, y: e.clientY, id: e.pointerId, active: false, moved: false };
    clearTimeout(pressTimer.current);
    pressTimer.current = setTimeout(() => {
      drag.current = null;
      if (longPressed.current) return;
      longPressed.current = true;
      navigator.vibrate?.(15);
      onLongPress(note);
    }, 480);
  };
  useEffect(() => () => clearTimeout(pressTimer.current), []);
  const onPointerMove = (e) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const mx = e.clientX - d.x;
    const my = e.clientY - d.y;
    if (Math.abs(mx) > 8 || Math.abs(my) > 8) clearTimeout(pressTimer.current);
    // No swiping while selecting, where cards don't swipe, or on someone else's note (pin and archive are the owner's).
    if (selecting || !onSwipe || (note.permission && note.permission !== 'owner')) return;
    if (!d.active) {
      if (Math.abs(my) > 10 && Math.abs(my) > Math.abs(mx)) {
        drag.current = null; // vertical scroll wins
        return;
      }
      if (Math.abs(mx) > 12 && Math.abs(mx) > Math.abs(my) * 1.5) {
        d.active = true;
        d.moved = true;
        ref.current?.setPointerCapture(e.pointerId);
      } else return;
    }
    setDx(mx);
  };
  const onPointerUp = () => {
    clearTimeout(pressTimer.current);
    const d = drag.current;
    drag.current = null;
    if (!d?.active) return;
    const el = ref.current;
    const w = el?.offsetWidth || 200;
    const dx = dxRef.current;
    if (Math.abs(dx) > w * SWIPE_AT) {
      // Past the threshold: the card leaves the way it was thrown, then the list closes the gap.
      const dir = dx > 0 ? 1 : -1;
      setDx(dir * (w + 40), true);
      if (el) el.style.opacity = '0';
      const done = () => {
        onSwipe(dir > 0 ? 'pin' : 'archive', note);
        if (el) {
          el.style.opacity = '';
          setDx(0);
        }
        endSwipe();
      };
      if (reducedMotion() || !el) done();
      else el.addEventListener('transitionend', done, { once: true });
    } else {
      setDx(0, true);
      el?.addEventListener('transitionend', endSwipe, { once: true });
    }
    // swallow the click that follows a drag
    const stop = (ev) => {
      ev.stopPropagation();
      ev.preventDefault();
    };
    el?.addEventListener('click', stop, { capture: true, once: true });
    setTimeout(() => el?.removeEventListener('click', stop, { capture: true }), 50);
  };

  const pinSide = side > 0;
  const iconSx = { transform: 'scale(calc(0.8 + var(--swipe, 0) * 0.4))' };

  return (
    <Box ref={wrapRef} sx={{ position: 'relative', breakInside: 'avoid', mb: 1.5 }}>
      {selecting && (
        <Box
          className="anim-pop-in"
          sx={{
            position: 'absolute',
            // Laid out inside the card's column, then nudged over the corner (a negative top would spill into the previous column).
            top: 0,
            left: 0,
            transform: 'translate(-6px, -6px)',
            width: 24,
            height: 24,
            borderRadius: '50%',
            zIndex: 2,
            pointerEvents: 'none',
            boxShadow: 1,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            border: '2px solid',
            borderColor: selected ? 'accent.main' : 'text.disabled',
            bgcolor: selected ? 'accent.main' : 'background.paper',
            color: 'accent.contrastText',
          }}
        >
          {selected && <Check sx={{ fontSize: 16 }} />}
        </Box>
      )}
      {side !== 0 && (
        <Box
          aria-hidden
          sx={{
            position: 'absolute',
            inset: 0,
            borderRadius: '16px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: pinSide ? 'flex-start' : 'flex-end',
            px: 2.5,
            bgcolor: pinSide ? 'primary.main' : 'grey.700',
            ...(archiveView && pinSide ? { opacity: 0 } : {}),
            color: pinSide ? 'primary.contrastText' : '#fff',
            opacity: 'calc(0.35 + var(--swipe, 0) * 0.65)',
          }}
        >
          {pinSide ? (
            note.pinned ? <PushPinOutlined sx={iconSx} /> : <PushPin sx={iconSx} />
          ) : archiveView ? (
            <UnarchiveOutlined sx={iconSx} />
          ) : (
            <ArchiveOutlined sx={iconSx} />
          )}
        </Box>
      )}
    <Card
      ref={ref}
      {...noteVtProps(note.id)}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onClickCapture={onClickCapture}
      sx={{
        position: 'relative',
        touchAction: 'pan-y',
        // No system text selection or link menu on a long hold.
        WebkitTouchCallout: 'none',
        userSelect: 'none',
        WebkitUserSelect: 'none',
        ...(tint ? { bgcolor: tint, borderColor: 'transparent' } : {}),
        ...(selected || active ? { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: -1 } : {}),
      }}
    >
      <CardActionArea onClick={() => onClick(note)} onContextMenu={onContextMenu} aria-pressed={selecting ? !!selected : undefined}>
        {img && (
          <Picture
            key={img}
            fit="cover"
            src={sized(img, 320)}
            original={img}
            srcSet={isOwnUpload(img) ? `${sized(img, 320)} 320w, ${sized(img, 960)} 960w` : undefined}
            sizes="320px"
            size={imageSize(img, note.image_sizes)}
            style={{ maxHeight: 180 }}
            alt=""
          />
        )}
        <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
          <Stack sx={{ alignItems: 'flex-start' }} direction="row" spacing={1}>
            <Typography variant="subtitle1" sx={{ fontWeight: 600, flex: 1, minWidth: 0, lineHeight: 1.3, overflowWrap: 'anywhere' }}>
              <Highlight text={note.title || (lines.length || locked ? '' : 'Untitled')} q={q} />
            </Typography>
            {files > 0 && (
              <Box component="span" aria-label={`${files} file${files === 1 ? '' : 's'}`} sx={{ display: 'inline-flex', alignItems: 'center', color: 'text.secondary', typography: 'caption', flexShrink: 0 }}>
                <AttachFileRounded sx={{ fontSize: 16, transform: 'rotate(45deg)' }} />
                {files > 1 && files}
              </Box>
            )}
            {note.comment_count > 0 && (
              <Box component="span" aria-label={`${note.comment_count} comment${note.comment_count === 1 ? '' : 's'}`} sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.25, color: 'text.secondary', typography: 'caption', flexShrink: 0 }}>
                <ChatBubbleOutlineRounded sx={{ fontSize: 16 }} />
                {note.comment_count}
              </Box>
            )}
            {note.created_by_app && (
              <Tooltip title={`Added by ${note.created_by_app}`}>
                <SmartToyOutlined fontSize="small" role="img" aria-label={`Added by ${note.created_by_app}`} sx={{ color: 'text.secondary' }} />
              </Tooltip>
            )}
            {note.collaborator_count > 0 && <PeopleOutline fontSize="small" sx={{ color: 'text.secondary' }} />}
            {note.pinned && <PushPin fontSize="small" sx={{ color: 'primary.main', transform: 'rotate(45deg)' }} />}
          </Stack>
          {lines.length > 0 && (
            <Box sx={{ mt: 0.5, color: 'text.secondary', typography: 'body2', overflowWrap: 'anywhere' }}>
              {lines.map((l, i) =>
                l.type === 'gap' ? (
                  <Box key={i} sx={{ height: 6 }} />
                ) : l.type === 'task' ? (
                  <Box key={i} sx={{ display: 'flex', alignItems: 'flex-start', gap: 0.5, ml: '-6px' }}>
                    <Box
                      component="span"
                      role="checkbox"
                      aria-checked={l.checked}
                      aria-label={l.text || 'Checklist item'}
                      tabIndex={canTick ? 0 : -1}
                      onPointerDown={(e) => canTick && e.stopPropagation()}
                      onClick={(e) => {
                        if (!canTick) return;
                        e.stopPropagation();
                        e.preventDefault();
                        onToggleTask(l.offset, note);
                      }}
                      onKeyDown={(e) => {
                        if (canTick && (e.key === ' ' || e.key === 'Enter')) {
                          e.preventDefault();
                          e.stopPropagation();
                          onToggleTask(l.offset, note);
                        }
                      }}
                      sx={{ display: 'inline-flex', p: '3px', mt: '-2px', borderRadius: '50%', color: l.checked ? 'primary.main' : 'text.secondary', cursor: canTick ? 'pointer' : 'default', '&:hover': canTick ? { bgcolor: 'action.hover' } : {} }}
                    >
                      {l.checked ? <CheckBox sx={{ fontSize: 18 }} /> : <CheckBoxOutlineBlank sx={{ fontSize: 18 }} />}
                    </Box>
                    <Box component="span" sx={{ flex: 1, minWidth: 0, ...(l.checked ? { textDecoration: 'line-through', opacity: 0.7 } : {}) }}>
                      <Highlight text={l.text} q={q} />
                    </Box>
                  </Box>
                ) : l.type === 'heading' ? (
                  <Typography key={i} variant="body2" sx={{ fontWeight: 600, color: 'text.primary' }} noWrap>
                    <Highlight text={l.text} q={q} />
                  </Typography>
                ) : l.type === 'bullet' ? (
                  <Box key={i} sx={{ display: 'flex', gap: 0.75, pl: l.indent ? 1.5 : 0 }}>
                    <span>{l.marker}</span>
                    <Box component="span" sx={{ flex: 1, minWidth: 0, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                      <Highlight text={l.text} q={q} />
                    </Box>
                  </Box>
                ) : (
                  <Box key={i} sx={{ display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                    <Highlight text={snippet(l.text, q)} q={q} />
                  </Box>
                ),
              )}
            </Box>
          )}
          {q && !locked && note.ocr_text && (() => {
            const first = q.split(/\s+/)[0].toLowerCase();
            const inText = `${note.title}\n${note.content}`.toLowerCase().includes(first);
            const i = note.ocr_text.toLowerCase().indexOf(first);
            if (inText || i < 0) return null;
            return (
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
                🖼 In image: <Highlight text={(i > 30 ? '…' : '') + note.ocr_text.slice(Math.max(0, i - 30), i + 60)} q={q} />
              </Typography>
            );
          })()}
          {locked && (
            <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center', mt: 0.5, color: 'text.secondary' }}>
              <LockOutlined fontSize="small" />
              <Typography variant="body2">Locked</Typography>
            </Stack>
          )}
          {note.permission && note.permission !== 'owner' && (
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
              Shared by {note.owner_name}
              {note.permission === 'view' ? ' · view only' : ''}
            </Typography>
          )}
          {(cardLabels.length > 0 || note.reminder_at) && (
            <Stack direction="row" spacing={0.5} sx={{ flexWrap: 'wrap', rowGap: 0.5, mt: 1 }}>
              {note.reminder_at && (
                <Chip
                  size="small"
                  variant="outlined"
                  icon={<AlarmOutlined />}
                  label={new Date(note.reminder_at).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}
                  sx={metaChip}
                />
              )}
              {cardLabels.slice(0, 3).map(([t, shown]) => (
                <Chip key={t} size="small" variant="outlined" icon={colorOf(t, labelColors) ? <ColorDot color={colorOf(t, labelColors)} size={8} /> : <LabelOutlined />} label={shown} title={t.split('/').join(' › ')} sx={metaChip} />
              ))}
            </Stack>
          )}
          <Typography variant="caption" color="text.disabled" sx={{ display: 'block', mt: 1 }}>
            {caption ?? (
              <>
                {friendlyDate(note.updated_at)}
                {note.dirty ? ' · not synced' : ''}
              </>
            )}
          </Typography>
        </CardContent>
      </CardActionArea>
    </Card>
    </Box>
  );
});

// The raw error, for support, behind a link.
function ErrorDetails({ text }) {
  const [open, setOpen] = useState(false);
  return open ? (
    <Typography variant="caption" sx={{ maxWidth: 360, overflowWrap: 'anywhere', fontFamily: 'ui-monospace, Menlo, monospace' }}>
      {text}
    </Typography>
  ) : (
    <Button size="small" color="inherit" onClick={() => setOpen(true)} sx={{ textDecoration: 'underline', minHeight: 32 }}>
      Details
    </Button>
  );
}

export function SkeletonGrid() {
  const heights = [120, 180, 90, 150, 110, 160];
  return (
    <Box sx={{ columnCount: { xs: 2, sm: 3, md: 4 }, columnGap: 1.5 }} aria-busy="true" aria-label="Loading notes">
      {heights.map((h, i) => (
        <Skeleton key={i} variant="rounded" height={h} sx={{ mb: 1.5, borderRadius: '16px', breakInside: 'avoid' }} />
      ))}
    </Box>
  );
}

// The FAB hides while the user scrolls down and comes back on the way up. Only scrolling the user
// does counts: the list restoring its position when you come back from a note is not a scroll down.
function useHideOnScroll() {
  const [hidden, setHidden] = useState(false);
  const root = useScroller();
  useEffect(() => {
    let last = scrollYOf(root);
    let ticking = false;
    // A tap (on Back, say) is not scrolling, so taps and clicks don't count; a fling keeps going for a moment.
    let input = 0;
    const SCROLL_KEYS = new Set(['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' ']);
    const onInput = (e) => {
      if (e.type === 'keydown' && !SCROLL_KEYS.has(e.key)) return;
      if (e.type === 'pointermove' && !e.buttons) return;
      input = performance.now();
    };
    const inputEvents = ['wheel', 'touchmove', 'keydown', 'pointermove'];
    inputEvents.forEach((t) => root.addEventListener(t, onInput, { passive: true }));
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        const y = scrollYOf(root);
        const byUser = performance.now() - input < 1500;
        if (!byUser) {
          last = y;
          if (y <= 80) setHidden(false);
        } else if (Math.abs(y - last) > 8) {
          setHidden(y > last && y > 80);
          last = y;
        }
        ticking = false;
      });
    };
    root.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      root.removeEventListener('scroll', onScroll);
      inputEvents.forEach((t) => root.removeEventListener(t, onInput));
    };
  }, [root]);
  return hidden;
}

// Material 3 search bar at the top of the notes list, holding the menu button and the account avatar.
export function SearchHeader({ inputRef, q, setQ, rail, sortButton, user, onAvatar, title, onClearTitle, onFocusChange, className }) {
  const { openDrawer, logout } = useShell();
  const pane = usePane();
  const scrolled = useScrolled();
  const [accountEl, setAccountEl] = useState(null);
  return (
    <Box
      component="header"
      className={className}
      sx={{
        position: 'sticky',
        top: 0,
        zIndex: 1100,
        px: 1.5,
        pt: 'calc(8px + env(safe-area-inset-top))',
        pb: 1,
        bgcolor: scrolled ? 'surface.scrolled' : 'surface.main',
        transition: transition('background-color', DUR.short4, EASE.linear),
        viewTransitionName: pane ? 'none' : 'appbar',
      }}
    >
      <Box
        role="search"
        sx={{
          display: 'flex',
          alignItems: 'center',
          height: 56,
          borderRadius: '28px',
          bgcolor: 'surface.search',
          pl: 0.5,
          pr: 0.5,
          maxWidth: 1200 - 24,
          mx: 'auto',
        }}
      >
        {rail ? (
          <SearchIcon sx={{ mx: 1.5, color: 'text.secondary' }} />
        ) : (
          <IconButton aria-label="Open menu" onClick={openDrawer}>
            <MenuIcon />
          </IconButton>
        )}
        {title && (
          <Chip
            label={
              <>
                {/* Phones show only the last part of a nested label; the full path is in the tooltip. */}
                <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' }, '#list-pane &': { display: 'none' } }}>{title.label}</Box>
                <Box component="span" sx={{ display: { xs: 'inline', sm: 'none' }, '#list-pane &': { display: 'inline' } }}>{title.short || title.label}</Box>
              </>
            }
            title={title.label}
            icon={title.icon}
            onDelete={onClearTitle}
            size="small"
            sx={{ ml: 0.5, mr: 0.5, maxWidth: title.view ? 'none' : '40%', minWidth: 0, flexShrink: title.view ? 0 : 1, '& .MuiChip-icon': { display: { xs: 'none', sm: 'flex' } }, '& .MuiChip-label': { pl: { xs: 1.25, sm: 1 } }, bgcolor: 'primaryContainer.main', color: 'primaryContainer.contrastText', '& .MuiChip-icon, & .MuiChip-deleteIcon': { color: 'inherit' } }}
            slotProps={{ deleteIcon: { 'aria-label': `Leave ${title.label}` } }}
          />
        )}
        <InputBase
          inputRef={inputRef}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              setQ('');
              e.currentTarget.querySelector('input')?.blur();
            }
          }}
          onFocus={() => onFocusChange?.(true)}
          // A short delay lets a tap on a filter chip land before the row hides.
          onBlur={() => setTimeout(() => onFocusChange?.(false), 200)}
          placeholder={title ? 'Search' : 'Search your notes'}
          sx={{ flex: 1, minWidth: 96, fontSize: 16, ml: 0.5 }}
          inputProps={{ 'aria-label': title ? `Search ${title.label}` : 'Search your notes', type: 'text', enterKeyHint: 'search', autoComplete: 'off' }}
        />
        {q ? (
          <IconButton aria-label="Clear search" onClick={() => setQ('')}>
            <Close />
          </IconButton>
        ) : (
          <>
            <SyncIndicator />
            {sortButton}
          </>
        )}
        <Tooltip title="Account and settings">
          <IconButton aria-label="Account and settings" onClick={(e) => setAccountEl(e.currentTarget)}>
            <Avatar sx={{ width: 32, height: 32, fontSize: 15, bgcolor: 'accent.main', color: 'accent.contrastText' }}>
              {(user?.display_name || user?.username || '?')[0].toUpperCase()}
            </Avatar>
          </IconButton>
        </Tooltip>
        <Menu
          anchorEl={accountEl}
          open={!!accountEl}
          onClose={() => setAccountEl(null)}
          anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
          transformOrigin={{ vertical: 'top', horizontal: 'right' }}
          slotProps={{ paper: { sx: { minWidth: 240, borderRadius: '16px' } } }}
        >
          <Box sx={{ px: 2, py: 1.25 }}>
            <Typography sx={{ fontWeight: 600 }} noWrap>
              {user?.display_name || user?.username}
            </Typography>
            <Typography variant="body2" color="text.secondary" noWrap>
              @{user?.username}
            </Typography>
          </Box>
          <Divider />
          {[
            ['Manage account', <ManageAccountsOutlined key="i" />, () => onAvatar('account')],
            ['Settings', <SettingsOutlined key="i" />, () => onAvatar()],
            ['Sign out', <LogoutOutlined key="i" />, () => logout()],
          ].map(([label, icon, run]) => (
            <MenuItem
              key={label}
              onClick={() => {
                setAccountEl(null);
                run();
              }}
              sx={{ minHeight: 48 }}
            >
              <ListItemIcon>{icon}</ListItemIcon>
              {label}
            </MenuItem>
          ))}
        </Menu>
      </Box>
    </Box>
  );
}

export default function NotesList({ pane = false, activeId = null }) {
  const notes = useNotes({ animate: true });
  // Coming back from a note, the card it shrinks into must be on screen before the picture is taken.
  useTransitionHold(!notes);
  const motionNav = useMotionNav();
  const { toast } = useShell();
  const fabHidden = useHideOnScroll();
  const fabRef = useRef(null);
  const nav = useNavigate();
  const [q, setQ] = useState('');
  // Results follow the query a moment behind the field, so typing never waits for the cards to redraw.
  const sq = useDeferredValue(q);
  const [filters, setFilters] = useState(NO_FILTERS);
  const [searchFocus, setSearchFocus] = useState(false);
  const [filterMenu, setFilterMenu] = useState(false);
  const prefs = useLabelPrefs();
  const [params] = useSearchParams();
  const tag = params.get('tag');
  const view = params.get('view');
  const { rail } = useShell();
  const { user } = useAuth();
  const [menuEl, setMenuEl] = useState(null);
  const reminders = view === 'reminders';
  const archiveView = view === 'archive';
  const sharedView = view === 'shared';
  const heading = tag || (reminders ? 'Reminders' : archiveView ? 'Archive' : sharedView ? 'Shared with me' : 'Notes');
  const mainView = !tag && !view;
  const viewIcon = reminders ? <AlarmOutlined /> : archiveView ? <ArchiveOutlined /> : sharedView ? <PeopleOutline /> : null;
  const [sort, setSortState] = useState(() => localStorage.getItem('notes.sort') || 'updated');
  const setSort = (v) => {
    localStorage.setItem('notes.sort', v);
    setSortState(v);
  };
  const [sortEl, setSortEl] = useState(null);
  const [selected, setSelected] = useState(() => new Set());
  const [bulkDialog, setBulkDialog] = useState(null);
  const selecting = selected.size > 0;
  // One-time tip about multi-select, shown once a few notes exist.
  const [tipSeen, setTipSeen] = useState(() => localStorage.getItem('notes.tip.longpress') === '1');
  const dismissTip = () => {
    localStorage.setItem('notes.tip.longpress', '1');
    setTipSeen(true);
  };
  useEffect(() => {
    if (selecting && !tipSeen) dismissTip();
  }, [selecting, tipSeen]);
  const theme = useTheme();
  const toggleSel = (id) =>
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  // A long press only ever selects, so a repeated trigger from one hold can't deselect.
  const addSel = (id) => setSelected((s) => (s.has(id) ? s : new Set(s).add(id)));
  const clearSel = () => setSelected(new Set());
  useBackToClose(selecting, clearSel);
  useEffect(() => {
    if (!selecting) return;
    const onKey = (e) => e.key === 'Escape' && clearSel();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selecting]);

  const filtered = useMemo(() => {
    if (!notes) return [];
    // Blank notes only exist while being written; they're dropped when the editor closes.
    let list = notes.filter((n) => n.title || n.content || n.encrypted);
    const s = sq.trim().toLowerCase();
    // Search looks everywhere, including the archive. Otherwise the archive has its own view.
    if (!s) list = list.filter((n) => (archiveView ? n.archived : !n.archived));
    if (sharedView) list = list.filter((n) => n.permission && n.permission !== 'owner');
    if (sort === 'title') list = [...list].sort((a, b) => (a.title || '').localeCompare(b.title || ''));
    else if (sort === 'created') list = [...list].sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));
    if (tag) list = list.filter((n) => hasLabel(n, tag));
    if (reminders)
      list = list.filter((n) => n.reminder_at).sort((a, b) => a.reminder_at.localeCompare(b.reminder_at));
    if (hasFilters(filters)) list = list.filter((n) => matchesFilters(n, filters, hasLabel));
    if (!s) return list;
    const terms = s.split(/\s+/).filter(Boolean);
    return list.filter((n) => {
      const hay = searchText(n);
      return terms.every((t) => hay.includes(t));
    });
  }, [notes, sq, tag, reminders, archiveView, sharedView, sort, filters]);
  const filtering = !!sq.trim() || hasFilters(filters);
  // The filter row shows while searching: the field focused, a query typed or a filter set.
  const showFilters = !selecting && (filtering || searchFocus || filterMenu);
  const filterTree = useMemo(() => (showFilters ? buildLabelTree(notes || []) : { roots: [], byKey: new Map() }), [showFilters, notes]);

  const total = notes ? notes.filter((n) => n.title || n.content || n.encrypted).length : 0;
  // An empty list only means "no notes yet" once the server has said so. Before the first sync
  // on this device it shows placeholders, and if that sync fails it says so with Retry.
  const syncState = useSyncState();
  const syncSummary = useSyncSummary();
  const online = useOnline();
  const [syncedBefore, setSyncedBefore] = useState(null);
  useEffect(() => {
    getMeta('since').then((v) => setSyncedBefore(!!v));
  }, [syncState.lastSync]);
  const firstSync =
    syncedBefore || syncState.lastSync
      ? 'done'
      : ['error', 'offline', 'unreachable'].includes(syncState.status) || syncSummary.kind === 'offline'
        ? 'failed'
        : 'loading';
  const pinned = archiveView ? [] : filtered.filter((n) => n.pinned);
  const others = archiveView ? filtered : filtered.filter((n) => !n.pinned);

  const newNote = async (fromTemplate) => {
    const base = fromTemplate ? { title: fromTemplate.title, content: fromTemplate.content, tags: fromTemplate.tags || [], color: fromTemplate.color || null } : {};
    const n = await createNote({ ...base, ...(tag ? { tags: addLabel(base.tags || [], tag) } : {}) });
    // The FAB expands into the new note (a template's note grows from the page instead).
    motionNav.openNote(n, { search: location.search, state: { isNew: true }, from: !base.content ? fabRef.current : undefined });
  };

  // Phones: the card grows into the editor. Wide screens: the note opens beside the list, keeping its label or view.
  const open = (n) => motionNav.openNote(n, { search: location.search });
  const searchRef = useRef(null);
  useBackToClose(!!q || hasFilters(filters), () => {
    setQ('');
    setFilters(NO_FILTERS);
    searchRef.current?.blur();
  });
  useEffect(() => {
    const onSearch = () => requestAnimationFrame(() => searchRef.current?.focus());
    if (new URLSearchParams(location.search).get('search') === '1') onSearch();
    window.addEventListener('notes:search', onSearch);
    return () => window.removeEventListener('notes:search', onSearch);
  }, []);

  const onSwipe = async (n, action) => {
    if (action === 'archive') {
      const archived = !n.archived;
      await updateNote(n.id, { archived, pinned: archived ? false : n.pinned });
      toast(archived ? 'Archived' : 'Moved back to notes', {
        label: 'Undo',
        onClick: () => updateNote(n.id, { archived: n.archived, pinned: n.pinned }),
      });
    } else if (action === 'trash') {
      await deleteNote(n.id);
      toast('Moved to trash', { label: 'Undo', onClick: () => restoreNote(n.id) });
    } else {
      if (archiveView) return;
      await updateNote(n.id, { pinned: !n.pinned });
      toast(n.pinned ? 'Unpinned' : 'Pinned', { label: 'Undo', onClick: () => updateNote(n.id, { pinned: n.pinned }) });
    }
  };

  // Pin, archive, colour, labels and trash organise the owner's notes, so shared notes are left out.
  const selNotes = () => filtered.filter((n) => selected.has(n.id) && (!n.permission || n.permission === 'owner'));
  const bulk = async (label, fn, undo) => {
    const list = selNotes();
    const before = list.map((n) => ({ ...n }));
    for (const n of list) await fn(n);
    clearSel();
    toast(`${label} ${list.length} note${list.length === 1 ? '' : 's'}`, undo && { label: 'Undo', onClick: () => before.forEach((b) => undo(b)) });
  };
  const allPinned = selecting && selNotes().every((n) => n.pinned);
  // Labels can be published as a public notebook.
  const [notebookOpen, setNotebookOpen] = useState(false);
  const [published, setPublished] = useState(null);
  const refreshNotebooks = () => {
    if (!tag || !navigator.onLine) return setPublished(null);
    Api.notebooks()
      .then((r) => setPublished((r.notebooks || []).some((n) => labelKey(n.label) === labelKey(tag))))
      .catch(() => setPublished(null));
  };
  useEffect(refreshNotebooks, [tag]);
  // On phones and in the narrow list pane the globe moves into the sort menu so search keeps its room.
  const narrow = useMediaQuery('(max-width:599px)') || pane;
  const publishLabel = published ? 'Public notebook' : 'Publish as notebook';
  const sortButton = (
    <>
      {tag && !narrow && (
        <Tooltip title={publishLabel}>
          <IconButton color={published ? 'primary' : 'inherit'} aria-label={publishLabel} onClick={() => setNotebookOpen(true)}>
            <PublicOutlined />
          </IconButton>
        </Tooltip>
      )}
      <NotebookDialog open={notebookOpen} onClose={() => setNotebookOpen(false)} label={tag} onChanged={refreshNotebooks} />
      <Tooltip title={tag && narrow ? 'Sort and publish' : 'Sort'}>
        <IconButton color="inherit" aria-label={tag && narrow ? 'Sort and publish' : 'Sort'} onClick={(e) => setSortEl(e.currentTarget)}>
          <SortIcon />
        </IconButton>
      </Tooltip>
      <Menu anchorEl={sortEl} open={!!sortEl} onClose={() => setSortEl(null)}>
        {[
          ['updated', 'Last edited'],
          ['created', 'Date created'],
          ['title', 'Title A to Z'],
        ].map(([k, label]) => (
          <MenuItem
            key={k}
            selected={sort === k}
            onClick={() => {
              setSort(k);
              setSortEl(null);
            }}
          >
            <ListItemIcon>{sort === k && <Check fontSize="small" />}</ListItemIcon>
            {label}
          </MenuItem>
        ))}
        {tag && narrow && <Divider />}
        {tag && narrow && (
          <MenuItem
            onClick={() => {
              setSortEl(null);
              setNotebookOpen(true);
            }}
          >
            <ListItemIcon>
              <PublicOutlined fontSize="small" color={published ? 'primary' : 'inherit'} />
            </ListItemIcon>
            {publishLabel}
          </MenuItem>
        )}
      </Menu>
    </>
  );

  // The same functions go to every card, so memoised cards skip re-rendering; they call the latest
  // handlers through a ref.
  const latestActions = useRef(null);
  useLayoutEffect(() => {
    latestActions.current = {
      click: (n) => (selecting ? toggleSel(n.id) : open(n)),
      longPress: (n) => addSel(n.id),
      swipe: (action, n) => onSwipe(n, action),
      toggleTask: (offset, n) => updateNote(n.id, { content: toggleTask(n.content, offset) }),
    };
  });
  const cardActions = useMemo(
    () => ({
      click: (n) => latestActions.current.click(n),
      longPress: (n) => latestActions.current.longPress(n),
      swipe: (a, n) => latestActions.current.swipe(a, n),
      toggleTask: (o, n) => latestActions.current.toggleTask(o, n),
    }),
    [],
  );
  const [tickedToBottom] = usePref('tickedToBottom');

  // Cards read in rows (newest across the top) and arrive in batches: the first screenful at once,
  // the rest while the browser is idle (see Masonry).
  const sm = useMediaQuery((t) => t.breakpoints.up('sm'));
  const md = useMediaQuery((t) => t.breakpoints.up('md'));
  const columns = pane ? 1 : md ? 4 : sm ? 3 : 2;
  const activeIndex = !activeId ? -1 : pinned.some((n) => n.id === activeId) ? pinned.findIndex((n) => n.id === activeId) : pinned.length + others.findIndex((n) => n.id === activeId);
  const [shown, gridRef] = useProgressiveCount(pinned.length + others.length, { atLeast: activeIndex });
  const renderCard = (n) => (
    <NoteCard
      key={n.id}
      note={n}
      q={sq.trim()}
      archiveView={archiveView}
      openLabel={tag}
      selecting={selecting}
      selected={selected.has(n.id)}
      active={activeId === n.id}
      tickedToBottom={tickedToBottom}
      onLongPress={cardActions.longPress}
      onClick={cardActions.click}
      onSwipe={cardActions.swipe}
      onToggleTask={cardActions.toggleTask}
    />
  );
  // `start`: where this grid's notes begin in pinned + others, so batches count across both.
  const grid = (list, start = 0) => {
    const items = list.slice(0, Math.max(0, shown - start));
    return items.length ? <Masonry items={items} start={start} columns={columns} estimate={estimateCard} renderItem={renderCard} /> : null;
  };

  // The contextual bar and the search bar fade into each other (Material 3 contextual top app bar).
  const [selState, setSelState] = useState({ selecting, left: false });
  if (selState.selecting !== selecting) setSelState({ selecting, left: selState.left || !selecting });
  const tipEnter = useEnterClass('anim-fade-in');
  const selectionBar = selecting && (
    <AppBar position="sticky" className="anim-fade-in" sx={{ pt: 'env(safe-area-inset-top)', viewTransitionName: pane ? 'none' : 'appbar', bgcolor: 'primaryContainer.main', color: 'primaryContainer.contrastText' }}>
      <Toolbar>
        <IconButton edge="start" color="inherit" aria-label="Clear selection" onClick={clearSel}>
          <Close />
        </IconButton>
        <Typography variant="h6" noWrap sx={{ flex: 1, minWidth: 0, ml: 1 }}>
          {selected.size}
          <Box component="span" sx={{ '@media (max-width:359px)': { display: 'none' }, '#list-pane &': { display: 'none' } }}>
            {' '}selected
          </Box>
        </Typography>
        {!archiveView && (
          <Tooltip title={allPinned ? 'Unpin' : 'Pin'}>
            <IconButton
              color="inherit"
              aria-label={allPinned ? 'Unpin selected' : 'Pin selected'}
              onClick={() => bulk(allPinned ? 'Unpinned' : 'Pinned', (n) => updateNote(n.id, { pinned: !allPinned }), (b) => updateNote(b.id, { pinned: b.pinned }))}
            >
              {allPinned ? <PushPinOutlined /> : <PushPin />}
            </IconButton>
          </Tooltip>
        )}
        <Tooltip title={archiveView ? 'Unarchive' : 'Archive'}>
          <IconButton
            color="inherit"
            aria-label={archiveView ? 'Unarchive selected' : 'Archive selected'}
            onClick={() =>
              bulk(archiveView ? 'Unarchived' : 'Archived', (n) => updateNote(n.id, { archived: !archiveView, pinned: archiveView ? n.pinned : false }), (b) =>
                updateNote(b.id, { archived: b.archived, pinned: b.pinned }),
              )
            }
          >
            {archiveView ? <UnarchiveOutlined /> : <ArchiveOutlined />}
          </IconButton>
        </Tooltip>
        <Tooltip title="Move to trash">
          <IconButton
            color="inherit"
            aria-label="Delete selected"
            onClick={() => bulk('Moved to trash', (n) => (n.permission && n.permission !== 'owner' ? null : deleteNote(n.id)), (b) => restoreNote(b.id))}
          >
            <DeleteOutlined />
          </IconButton>
        </Tooltip>
        <IconButton color="inherit" edge="end" aria-label="More actions" onClick={(e) => setMenuEl(e.currentTarget)}>
          <MoreVert />
        </IconButton>
        <Menu anchorEl={menuEl} open={!!menuEl} onClose={() => setMenuEl(null)}>
          <MenuItem onClick={() => { setMenuEl(null); setBulkDialog('color'); }}>
            <ListItemIcon><PaletteOutlined /></ListItemIcon>
            Colour
          </MenuItem>
          <MenuItem onClick={() => { setMenuEl(null); setBulkDialog('label'); }}>
            <ListItemIcon><LabelOutlined /></ListItemIcon>
            Add labels
          </MenuItem>
          <MenuItem onClick={() => { setMenuEl(null); setSelected(new Set(filtered.map((n) => n.id))); }}>
            <ListItemIcon><SelectAll /></ListItemIcon>
            Select all
          </MenuItem>
        </Menu>
      </Toolbar>
    </AppBar>
  );

  return (
    <Page
      header={
        <>
          {selectionBar}
          {!selecting && (
            <SearchHeader
              inputRef={searchRef}
              q={q}
              setQ={setQ}
              rail={rail}
              sortButton={sortButton}
              user={user}
              onAvatar={(page) => nav(page ? `/settings?page=${page}` : '/settings')}
              title={mainView ? null : { label: tag ? tag.split('/').join(' › ') : heading, short: tag ? tag.split('/').pop() : sharedView ? 'Shared' : heading, icon: tag ? <LabelOutlined /> : viewIcon, view: !tag }}
              onClearTitle={() => navTransition('fade', () => nav('/'))}
              onFocusChange={setSearchFocus}
              className={selState.left ? 'anim-fade-in' : undefined}
            />
          )}
        </>
      }
    >
      <ColorDialog
        open={bulkDialog === 'color'}
        value={null}
        colors={NOTE_COLORS}
        mode={theme.palette.mode}
        onClose={() => setBulkDialog(null)}
        onSave={(color) => {
          setBulkDialog(null);
          bulk('Coloured', (n) => updateNote(n.id, { color }), (b) => updateNote(b.id, { color: b.color }));
        }}
      />
      <LabelsDialog
        open={bulkDialog === 'label'}
        note={null}
        onClose={() => setBulkDialog(null)}
        onSave={({ tags }) => {
          setBulkDialog(null);
          if (!tags.length) return;
          bulk(
            'Labelled',
            (n) => updateNote(n.id, { tags: tags.reduce((acc, t) => addLabel(acc, t), n.tags || []) }),
            (b) => updateNote(b.id, { tags: b.tags }),
          );
        }}
      />
      {/* Room below the last card for the + button (64px, 20px from the edge) and the home indicator. */}
      <Box sx={{ p: 1.5, pb: rail || archiveView || sharedView ? 4 : 'calc(112px + env(safe-area-inset-bottom))', maxWidth: 1200, mx: 'auto' }}>
        {showFilters && (
          <SearchFilters value={filters} onChange={setFilters} tree={filterTree} labelColors={prefs.colors} labelSort={prefs.sort} count={filtered.length} onMenu={setFilterMenu} hideLabel={!!tag} />
        )}
        {!tipSeen && mainView && !sq && !selecting && !showFilters && filtered.length >= 3 && (
          <Card
            variant="outlined"
            role="note"
            className={tipEnter}
            sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 1.5, pl: 2, pr: 1, py: 1, borderRadius: '16px', bgcolor: 'primaryContainer.main', color: 'primaryContainer.contrastText', borderColor: 'transparent' }}
          >
            <TouchAppOutlined />
            <Typography variant="body2" sx={{ flex: 1, minWidth: 0 }}>
              {window.matchMedia('(pointer: coarse)').matches
                ? 'Long-press a note to select it, then pin, archive or label several at once.'
                : 'Right-click a note to select it, then pin, archive or label several at once.'}
            </Typography>
            <Button color="inherit" onClick={dismissTip} sx={{ flexShrink: 0, fontWeight: 600 }}>
              Got it
            </Button>
          </Card>
        )}
        {notes && total > 0 && filtered.length === 0 && !sq && hasFilters(filters) && (
          <Typography color="text.secondary" align="center" sx={{ mt: 8 }}>
            No notes match these filters.{' '}
            <Button size="small" onClick={() => setFilters(NO_FILTERS)}>
              Clear filters
            </Button>
          </Typography>
        )}
        {notes && total > 0 && filtered.length === 0 && !sq && !hasFilters(filters) && (
          <Typography color="text.secondary" align="center" sx={{ mt: 8 }}>
            {reminders
              ? 'No notes with reminders.'
              : archiveView
                ? 'Nothing archived. Swipe a note left to archive it.'
                : sharedView
                  ? 'Nobody has shared a note with you yet.'
                  : 'No notes here yet.'}
          </Typography>
        )}
        {(!notes || (total === 0 && firstSync === 'loading')) && <SkeletonGrid />}
        {notes && total === 0 && firstSync === 'failed' && (
          <Stack spacing={1} role="alert" sx={{ alignItems: 'center', textAlign: 'center', mt: 12, px: 2, color: 'text.secondary' }}>
            <CloudOffOutlined sx={{ fontSize: 72, color: 'text.disabled' }} />
            <Typography variant="h6" color="text.primary">
              Couldn't load your notes
            </Typography>
            <Typography variant="body2" sx={{ maxWidth: 360 }}>
              {!online
                ? "You're offline. Your notes will appear here once you're back online."
                : syncSummary.kind === 'error'
                  ? 'Something went wrong on the server. Your notes are safe there and will appear once it recovers.'
                  : "Can't connect to the server right now. Your notes are safe there and will appear once it answers."}
            </Typography>
            {online && syncSummary.detail && <ErrorDetails text={syncSummary.detail} />}
            <Button variant="contained" startIcon={<Refresh />} onClick={() => sync()} sx={{ mt: 1 }}>
              Retry
            </Button>
          </Stack>
        )}
        {notes && total === 0 && firstSync === 'done' && (
          <Stack spacing={1} sx={{ alignItems: 'center', mt: 12, color: 'text.secondary' }}>
            <StickyNote2Outlined sx={{ fontSize: 72, color: 'primary.main' }} />
            <Typography variant="h6">No notes yet</Typography>
            <Typography variant="body2">Tap the + button to write your first note.</Typography>
          </Stack>
        )}
        {notes && total > 0 && filtered.length === 0 && sq && (
          <Typography color="text.secondary" align="center" sx={{ mt: 8 }}>
            No notes match “{sq}”
          </Typography>
        )}
        <div ref={gridRef}>
        {pinned.length > 0 && (
          <>
            <Typography variant="overline" color="text.secondary" sx={{ px: 1 }}>
              Pinned
            </Typography>
            {grid(pinned)}
            {others.length > 0 && (
              <Typography variant="overline" color="text.secondary" sx={{ px: 1 }}>
                Others
              </Typography>
            )}
          </>
        )}
        {grid(others, pinned.length)}
        </div>
      </Box>
      {!rail && !archiveView && !sharedView && (
      // Rendered at the end of <body> so page enter animations can't pull it away from the screen corner.
      <Portal disablePortal={pane}>
      <Fab
        ref={fabRef}
        color="primary"
        aria-label="New note"
        onClick={() => newNote()}
        sx={{
          position: pane ? 'sticky' : 'fixed',
          ...(pane ? { float: 'right', mr: 2.5, mb: 2.5, bottom: 20 } : { right: 20, bottom: 'calc(20px + env(safe-area-inset-bottom))' }),
          width: 64,
          height: 64,
          transform: fabHidden || selecting ? 'translateY(calc(100% + 40px)) scale(0.6)' : 'none',
          opacity: fabHidden || selecting ? 0 : 1,
          transition: `${transition('transform', DUR.medium1, EASE.emphasized)}, ${transition('opacity', DUR.short4, EASE.linear)}`,
          '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
        }}
      >
        <Add fontSize="large" />
      </Fab>
      </Portal>
      )}
    </Page>
  );
}
