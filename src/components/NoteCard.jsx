import { memo, useEffect, useRef, useState } from 'react';
import { getPref } from '../prefs';
import { Box, Card, CardActionArea, CardContent, Chip, Stack, Tooltip, Typography } from '@mui/material';
import PushPin from '@mui/icons-material/PushPin';
import AlarmOutlined from '@mui/icons-material/AlarmOutlined';
import PushPinOutlined from '@mui/icons-material/PushPinOutlined';
import { DUR, EASE, noteVtProps, reducedMotion, transition } from '../motion';
import { formatDate, friendlyDate } from '../format';
import { num, t, tn, tx } from '../i18n';
import { noteColor } from '../notes';
import { editedAt } from '../noteFields';
import { useTheme } from '@mui/material/styles';
import ArchiveOutlined from '@mui/icons-material/ArchiveOutlined';
import UnarchiveOutlined from '@mui/icons-material/UnarchiveOutlined';
import LockOutlined from '@mui/icons-material/LockOutlined';
import PeopleOutline from '@mui/icons-material/PeopleOutlined';
import ChatBubbleOutlineRounded from '@mui/icons-material/ChatBubbleOutlineRounded';
import AttachFileRounded from '@mui/icons-material/AttachFileRounded';
import SmartToyOutlined from '@mui/icons-material/SmartToyOutlined';
import CheckBox from '@mui/icons-material/CheckBox';
import CheckBoxOutlineBlank from '@mui/icons-material/CheckBoxOutlineBlank';
import { imageSize, isOwnUpload, sized } from '../media';
import Picture from './Picture';
import { colorOf, useLabelPrefs } from '../labels';
import { ColorDot } from './LabelsSection';
import LabelOutlined from '@mui/icons-material/LabelOutlined';
import { DueChip } from './DueChip';
import { cardParts, snippet } from './noteCardParts';
import { useModule } from '../modules/useModules';
import ErrorBoundary from './ErrorBoundary';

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

// Material 3 assist chips for metadata: outlined, with an icon.
const REMINDER = { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' };
const metaChip = { fontSize: '0.75rem', borderColor: 'divider', bgcolor: 'transparent', '& .MuiChip-icon': { fontSize: '0.875rem', ml: '6px' } };

// The round select mark on a card's corner. It is drawn with pseudo-elements that appear once
// an ancestor (the list) carries data-selecting, so select mode starts and ends without a render
// of every card; only cards whose `selected` changes re-render. It pops in when it appears.
const MARK = {
  content: '""',
  position: 'absolute',
  // Laid out inside the card's column, then nudged over the corner (a negative top would spill into the previous column).
  top: 0,
  left: 0,
  transform: 'translate(-6px, -6px)',
  width: 24,
  height: 24,
  borderRadius: '50%',
  pointerEvents: 'none',
  animation: 'var(--dur-short4) var(--ease-emphasized-decelerate) backwards vt-pop-in',
  '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
  forcedColorAdjust: 'none', // Windows' contrast themes would leave no tick
};
const TICK = 'url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 24 24%27%3E%3Cpath d=%27M9 16.17 4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z%27/%3E%3C/svg%3E") center / 16px no-repeat';
const WRAP = {
  position: 'relative',
  breakInside: 'avoid',
  mb: 1.5,
  '[data-selecting] &::before': { ...MARK, zIndex: 2, boxShadow: 1, border: '2px solid', borderColor: 'text.disabled', bgcolor: 'background.paper' },
  '[data-selecting] &[data-selected]::before': { borderColor: 'accent.main', bgcolor: 'accent.main' },
  '[data-selecting] &[data-selected]::after': { ...MARK, zIndex: 3, bgcolor: 'accent.contrastText', WebkitMask: TICK, mask: TICK },
};

/**
 * A note in a list. Callbacks get the note as an argument (onClick(note), onLongPress(note),
 * onSwipe(action, note), onToggleTask(offset, note)), so a list can pass the same functions to every
 * card and a card only re-renders when its own note or state changes.
 */
const Drawn = memo(function DrawnNoteCard({ note, onClick, onSwipe, q, archiveView, selected, onLongPress, active, onToggleTask, openLabel, caption, tickedToBottom = getPref('tickedToBottom') }) {
  // Comment counts and reminder chips belong to their modules.
  const comments = useModule('comments');
  const reminders = useModule('reminders');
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
  const labelColors = useLabelPrefs('colors');
  const locked = note.locked;
  // Previews keep the note's shape; while searching they start near the first matching line.
  const { img, lines, files } = cardParts(note, q, tickedToBottom);
  const canTick = !!onToggleTask && note.permission !== 'view';
  // Select mode is read from the list's data-selecting attribute when a finger or key acts, so
  // entering and leaving it doesn't re-render every card (see MARK and selectScope.js).
  const selecting = () => !!wrapRef.current?.closest('[data-selecting]');
  const ticking = () => canTick && !selecting();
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
    // A card in a masonry grid is clipped to its box while it skips off-screen rendering (see Masonry).
    if (x) wrapRef.current?.parentElement?.classList.add('masonry-free');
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
    drag.current = { x: e.clientX, y: e.clientY, id: e.pointerId, active: false, moved: false, still: selecting() || !onSwipe };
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
    if (d.still) return; // no swiping while selecting, or where cards don't swipe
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
    setDx(archiveView ? Math.min(0, mx) : mx); // notes in the Archive aren't pinned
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
    <Box ref={wrapRef} data-selected={selected ? '' : undefined} sx={WRAP}>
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
            color: pinSide ? 'primary.contrastText' : '#fff',
            opacity: 'calc(0.35 + var(--swipe, 0) * 0.65)',
          }}
        >
          {pinSide ? (
            note.pinned ? <PushPinOutlined sx={iconSx} /> : <PushPin sx={iconSx} />
          ) : note.archived ? (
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
        ...(selected || active ? { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: -1, '& .MuiCardActionArea-root.Mui-focusVisible': { outlineOffset: '-7px' } } : {}),
      }}
    >
      <CardActionArea onClick={() => onClick(note)} onContextMenu={onContextMenu} aria-pressed={selected ? true : undefined}>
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
              <Highlight text={note.title || (lines.length || locked ? '' : t('Untitled'))} q={q} />
            </Typography>
            {files > 0 && (
              <Box component="span" aria-label={tn(files, '{n} file', '{n} files')} sx={{ display: 'inline-flex', alignItems: 'center', color: 'text.secondary', typography: 'caption', flexShrink: 0 }}>
                <AttachFileRounded sx={{ fontSize: 16, transform: 'rotate(45deg)' }} />
                {files > 1 && num(files)}
              </Box>
            )}
            {comments && note.comment_count > 0 && (
              <Box component="span" aria-label={tn(note.comment_count, '{n} comment', '{n} comments')} sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.25, color: 'text.secondary', typography: 'caption', flexShrink: 0 }}>
                <ChatBubbleOutlineRounded sx={{ fontSize: 16 }} />
                {num(note.comment_count)}
              </Box>
            )}
            {note.created_by_app && (
              <Tooltip title={t('Added by {name}', { name: note.created_by_app })}>
                <SmartToyOutlined fontSize="small" role="img" aria-label={t('Added by {name}', { name: note.created_by_app })} sx={{ color: 'text.secondary' }} />
              </Tooltip>
            )}
            {note.collaborator_count > 0 && <PeopleOutline fontSize="small" sx={{ color: 'text.secondary' }} />}
            {note.archived && !archiveView && <ArchiveOutlined fontSize="small" titleAccess={t('Archived', { ctx: 'state' })} sx={{ color: 'text.secondary' }} />}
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
                      aria-label={l.text || t('Checklist item')}
                      tabIndex={canTick ? 0 : -1}
                      onPointerDown={(e) => ticking() && e.stopPropagation()}
                      onClick={(e) => {
                        if (!ticking()) return;
                        e.stopPropagation();
                        e.preventDefault();
                        onToggleTask(l.offset, note);
                      }}
                      onKeyDown={(e) => {
                        if ((e.key === ' ' || e.key === 'Enter') && ticking()) {
                          e.preventDefault();
                          e.stopPropagation();
                          onToggleTask(l.offset, note);
                        }
                      }}
                      sx={{ display: 'inline-flex', p: '3px', mt: '-2px', borderRadius: '50%', color: l.checked ? 'primary.main' : 'text.secondary', cursor: canTick ? 'pointer' : 'default', '&:hover': canTick ? { bgcolor: 'action.hover' } : {}, '[data-selecting] &': { cursor: 'inherit', bgcolor: 'transparent' } }}
                    >
                      {l.checked ? <CheckBox sx={{ fontSize: '1.125rem' }} /> : <CheckBoxOutlineBlank sx={{ fontSize: '1.125rem' }} />}
                    </Box>
                    <Box component="span" sx={{ flex: 1, minWidth: 0 }}>
                      <span style={l.checked ? { textDecoration: 'line-through' } : undefined}>
                        <Highlight text={l.text} q={q} />
                      </span>{' '}
                      {l.due && <DueChip date={l.due} done={l.checked} />}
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
              <Typography variant="caption" color="textSecondary" sx={{ display: 'block', mt: 0.5 }}>
                🖼 {tx('In image: {text}', { text: <Highlight text={(i > 30 ? '…' : '') + note.ocr_text.slice(Math.max(0, i - 30), i + 60)} q={q} /> })}
              </Typography>
            );
          })()}
          {locked && (
            <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center', mt: 0.5, color: 'text.secondary' }}>
              <LockOutlined fontSize="small" />
              <Typography variant="body2">{t('Locked')}</Typography>
            </Stack>
          )}
          {note.permission && note.permission !== 'owner' && (
            <Typography variant="caption" color="textSecondary" sx={{ display: 'block', mt: 0.5 }}>
              {note.owner_name ? t('Shared by {name}', { name: note.owner_name }) : t('Shared')}
              {note.permission === 'view' ? ` · ${t('view only')}` : ''}
            </Typography>
          )}
          {(cardLabels.length > 0 || (reminders && note.reminder_at)) && (
            <Stack direction="row" spacing={0.5} sx={{ flexWrap: 'wrap', rowGap: 0.5, mt: 1 }}>
              {reminders && note.reminder_at && (
                <Chip
                  size="small"
                  variant="outlined"
                  icon={<AlarmOutlined />}
                  label={formatDate(new Date(note.reminder_at), REMINDER) || t('Reminder')}
                  sx={metaChip}
                />
              )}
              {cardLabels.slice(0, 3).map(([t, shown]) => (
                <Chip key={t} size="small" variant="outlined" icon={colorOf(t, labelColors) ? <ColorDot color={colorOf(t, labelColors)} size={8} /> : <LabelOutlined />} label={shown} title={t.split('/').join(' › ')} sx={metaChip} />
              ))}
            </Stack>
          )}
          <Typography variant="caption" color="textSecondary" sx={{ display: 'block', mt: 1 }}>
            {caption ?? (
              <>
                {friendlyDate(editedAt(note))}
                {note.dirty ? ` · ${t('not synced')}` : ''}
              </>
            )}
          </Typography>
        </CardContent>
      </CardActionArea>
    </Card>
    </Box>
  );
});

/** A note that can't be drawn is a plain card with its title, so the rest of the list stays and the note still opens. */
const NoteCard = memo(function NoteCard(props) {
  const { note, onClick } = props;
  return (
    <ErrorBoundary
      resetKey={note}
      fallback={() => (
        <Card sx={{ mb: 1.5, breakInside: 'avoid' }}>
          <CardActionArea onClick={() => onClick?.(note)} sx={{ p: 2 }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 600, lineHeight: 1.3, overflowWrap: 'anywhere' }}>
              {(!note.locked && typeof note.title === 'string' && note.title) || t('Untitled')}
            </Typography>
            <Typography variant="body2" color="textSecondary" sx={{ mt: 0.5 }}>
              {t("This part couldn't be shown")}
            </Typography>
          </CardActionArea>
        </Card>
      )}
    >
      <Drawn {...props} />
    </ErrorBoundary>
  );
});

export default NoteCard;
