import { memo, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { getPref } from '../prefs';
import { Box, Button, Card, CardActionArea, CardContent, Chip, Stack, Typography } from '@mui/material';
import PushPin from '@mui/icons-material/PushPin';
import AlarmOutlined from '@mui/icons-material/AlarmOutlined';
import AlarmOnOutlined from '@mui/icons-material/AlarmOnOutlined';
import Check from '@mui/icons-material/Check';
import PushPinOutlined from '@mui/icons-material/PushPinOutlined';
import { DUR, EASE, noteVtProps, reducedMotion, transition } from '../motion';
import { dateTime, friendlyDate, reminderTime } from '../format';
import { commas, num, t, tn, tx } from '../i18n';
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
import { DateText, DueChip } from './DueChip';
import RepeatMark from './RepeatMark';
import { cardParts, inPictures, snippet, TITLE_LINES } from './noteCardParts';
import { Highlight } from './highlight';
import { useModule } from '../modules/useModules';
import { madeBy } from '../modules/custom/info';
import { useAuth } from '../AuthContext';
import ErrorBoundary from './ErrorBoundary';
import { lazyPart } from '../lazyPart';
import { MOUSE } from '../overlayScrollbars';
import { struck } from '../markdown/listLook';
import { CLAMPED_TAILS, NOTE_FONT } from '../noteText';

// The buttons a mouse or the keyboard finds on a card: fetched the first time they are needed.
const CardTools = lazyPart(() => import('./CardTools'));

const SWIPE_AT = 0.35;

// Material 3 assist chips for metadata: outlined, with an icon.
const hasPassed = (at) => !(at > Date.now());
const LABELS_SHOWN = 3;
const pathOf = (label) => label.split('/').join(' › ');
const metaChip = { fontSize: '0.75rem', borderColor: 'divider', bgcolor: 'transparent', '& .MuiChip-icon': { fontSize: '0.875rem', ml: '6px' } };
// (On two lines rather than without its end.)
const reminderChip = { ...metaChip, height: 'auto', minHeight: '1.5rem', '& .MuiChip-label': { whiteSpace: 'normal' } };
// The text of a task, with its due date: on two lines rather than without its end, but first it may reach into the room
// around the card's text. (At 320 px "Wednesday" doesn't fit without that.)
const DUE_TEXT = { flex: 1, minWidth: 0, '& .due': { width: 'max-content', maxWidth: 'calc(100% + 10px)', whiteSpace: 'normal', '@media (max-width:339px)': { px: '4px' } } };
const passedChip = { ...reminderChip, color: 'text.secondary' };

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
  mb: 1.5,
  '[data-selecting] &::before': { ...MARK, zIndex: 2, boxShadow: 1, border: '2px solid', borderColor: 'text.disabled', bgcolor: 'background.paper' },
  '[data-selecting] &[data-selected]::before': { borderColor: 'accent.main', bgcolor: 'accent.main' },
  '[data-selecting] &[data-selected]::after': { ...MARK, zIndex: 3, bgcolor: 'accent.contrastText', WebkitMask: TICK, mask: TICK },
};

// The title has the card's whole width: the pin sits in the corner, in the room the card leaves around its text.
const TITLE = { ...CLAMPED_TAILS, fontFamily: NOTE_FONT, fontWeight: 600, lineHeight: 1.3, overflowWrap: 'break-word', display: '-webkit-box', WebkitLineClamp: TITLE_LINES, WebkitBoxOrient: 'vertical', overflow: 'hidden' };
const PIN = { position: 'absolute', top: 5, right: 5, fontSize: 16, color: 'primary.main', transform: 'rotate(45deg)' };

const ROOMY = `@media ${MOUSE} and (min-width:880px)`;
const AWAY = {
  transition: transition('opacity', DUR.short3, EASE.linear),
  '.note-card:hover &, .note-card:has(:focus-visible) &': { opacity: 0 },
  '[data-selecting] .note-card &': { opacity: 1 }, // (no buttons then)
};
// The last row: when the note was written in, and small marks for what else there is to know about it.
const FACTS = {
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  columnGap: 1,
  mt: 1,
  minHeight: 20,
  color: 'text.secondary',
  typography: 'caption',
  '& > span': { display: 'inline-flex', alignItems: 'center', gap: '2px', whiteSpace: 'nowrap' },
  '& svg': { fontSize: '0.9375rem' },
  // "not synced" comes and goes with every change: it takes the room that is left, and never makes the card taller.
  '& > .unsent': { display: 'block', flex: '1 1 0', minWidth: 0, ml: -1, overflow: 'hidden', textOverflow: 'ellipsis' },
  // The card's buttons come up at the end of this row. The narrow cards of a small window have no room for both: from
  // this width on cards are at least 240 px wide (see columnsFor).
  [ROOMY]: { pr: '88px' },
  [`@media ${MOUSE} and (max-width:879px)`]: AWAY,
};
// "Done" always shows there: next to the date, or on a line below it where they don't fit side by side.
const DONE_WIDTH = '30px + 1.9rem'; // (its picture and its word)
const FACTS_DONE = {
  '&::after': { content: '""', width: `calc(${DONE_WIDTH})`, height: 20 }, // (before what the media queries change)
  ...FACTS,
  [ROOMY]: { '&::after': { width: `calc(88px + ${DONE_WIDTH})` } },
  [`@media ${MOUSE} and (max-width:879px)`]: {}, // (under 600 px the other buttons stay away, see CardTools)
  [`@media ${MOUSE} and (min-width:600px) and (max-width:879px)`]: AWAY,
};
function Mark({ name, n, children }) {
  return (
    <span role="img" aria-label={name} title={name}>
      {children}
      {n && num(n)}
    </span>
  );
}

const DONE = { pointerEvents: 'auto', px: 1, minWidth: 0, '& .MuiButton-startIcon': { ml: 0, mr: 0.5 } };

// What lies over a card without being part of its own button: the tools (CardTools) and "Done". The card is pressed through it.
const OVER = { position: 'absolute', inset: 0, zIndex: 1, display: 'flex', justifyContent: 'flex-end', alignItems: 'flex-end', pr: '9px', pb: '7px', pointerEvents: 'none' };

/**
 * A note in a list. Callbacks get the note as an argument (onClick(note), onLongPress(note),
 * onSwipe(action, note), onToggleTask(offset, note), onAction(action, note)), so a list can pass the same
 * functions to every card and a card only re-renders when its own note or state changes.
 * onAction: what the card's buttons do, see CardTools; without it there are none. `done`: a "Done" button puts away the
 * note's reminder (action 'done'). `today`: new at midnight, for what the dates on it are called.
 */
const Drawn = memo(function DrawnNoteCard({ note, onClick, onSwipe, q, archiveView, selected, onLongPress, active, onToggleTask, onAction, done, today, openLabel, caption, tickedToBottom = getPref('tickedToBottom') }) {
  // Comment counts and reminder chips belong to their modules.
  const { user } = useAuth();
  const comments = useModule('comments');
  const reminders = useModule('reminders');
  // Inside a label view, chips show only the part below the open label, and the open label itself is left out.
  const openLo = (openLabel || '').toLowerCase();
  const cardLabels = (note.tags || [])
    .map((t) => {
      const lo = t.toLowerCase();
      if (openLo && lo === openLo) return null;
      const rest = openLo && lo.startsWith(openLo + '/') ? t.slice(openLo.length + 1) : t;
      return [t, pathOf(rest)];
    })
    .filter(Boolean);
  const theme = useTheme();
  const labelColors = useLabelPrefs('colors');
  const locked = note.locked;
  // Previews keep the note's shape; while searching they start near the first matching line.
  const { img, lines, files } = cardParts(note, q, tickedToBottom);
  const inImage = q && !locked && inPictures(note, q);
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
  // A card that was swiped away shows again where it belongs once the note has changed. (Or after a moment, when
  // nothing came of it.) Sooner, it would flash up in its old place.
  const away = useRef(0);
  const comeBack = useCallback(() => {
    clearTimeout(away.current);
    if (!away.current || !ref.current) return;
    away.current = 0;
    ref.current.style.opacity = '';
    setDx(0);
  }, []);
  useLayoutEffect(() => comeBack, [note, comeBack]);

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
        endSwipe();
        away.current = setTimeout(comeBack, 1000);
      };
      if (reducedMotion() || !el) done();
      else el.addEventListener('transitionend', done, { once: true });
    } else {
      setDx(0, true);
      if (reducedMotion() || !el) endSwipe();
      else el.addEventListener('transitionend', endSwipe, { once: true });
    }
    // swallow the click that follows a drag
    const stop = (ev) => {
      ev.stopPropagation();
      ev.preventDefault();
    };
    el?.addEventListener('click', stop, { capture: true, once: true });
    setTimeout(() => el?.removeEventListener('click', stop, { capture: true }), 50);
  };

  // Drawn from the first time a mouse or the focus is on the card; CSS shows and hides them from then on. (onPointerOver,
  // as React misses the "enter" of a card that came up under a mouse that stands still.)
  const [tools, setTools] = useState(false);
  const wake = onAction && !tools ? (e) => e.pointerType !== 'touch' && matchMedia(MOUSE).matches && setTools(true) : undefined;

  const title = note.title || (lines.length || locked ? '' : t('Untitled'));
  const moreLabels = cardLabels.slice(LABELS_SHOWN);
  const rings = reminders && note.reminder_at ? new Date(note.reminder_at) : null;
  const repeats = !!note.reminder_repeat;
  const rang = rings && !repeats && hasPassed(rings); // (one that repeats goes on to its next time by itself)
  const pinSide = side > 0;
  const iconSx = { transform: 'scale(calc(0.8 + var(--swipe, 0) * 0.4))' };

  return (
    <Box ref={wrapRef} className="note-card" data-selected={selected ? '' : undefined} onPointerOver={wake} onFocus={wake} sx={WRAP}>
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
        <CardContent sx={{ position: 'relative', p: 2, '&:last-child': { pb: 2 } }}>
          {note.pinned && <PushPin titleAccess={t('Pinned')} sx={PIN} />}
          {title && (
            <Typography variant="subtitle1" sx={TITLE}>
              <Highlight text={title} q={q} />
            </Typography>
          )}
          {lines.length > 0 && (
            <Box sx={{ mt: 0.5, color: 'text.secondary', typography: 'body2', fontFamily: NOTE_FONT, overflowWrap: 'anywhere' }}>
              {lines.map((l, i) =>
                l.type === 'gap' ? (
                  <Box key={i} sx={{ height: 6 }} />
                ) : l.type === 'task' ? (
                  <Box key={i} sx={{ display: 'flex', alignItems: 'flex-start', gap: 0.5, ml: '-6px' }}>
                    <Box
                      component="span"
                      {...(l.checked ? { role: 'img', 'aria-label': t('Ticked') } : { 'aria-hidden': true })} // the card is one button: no stop inside it
                      onPointerDown={(e) => ticking() && e.stopPropagation()}
                      onClick={(e) => {
                        if (!ticking()) return;
                        e.stopPropagation();
                        e.preventDefault();
                        onToggleTask(l.offset, note);
                      }}
                      sx={{ display: 'inline-flex', p: '3px', mt: '-2px', borderRadius: '50%', color: l.checked ? 'primary.main' : 'text.secondary', cursor: canTick ? 'pointer' : 'default', '&:hover': canTick ? { bgcolor: 'action.hover' } : {}, '[data-selecting] &': { cursor: 'inherit', bgcolor: 'transparent' } }}
                    >
                      {l.checked ? <CheckBox sx={{ fontSize: '1.125rem' }} /> : <CheckBoxOutlineBlank sx={{ fontSize: '1.125rem' }} />}
                    </Box>
                    <Box component="span" sx={DUE_TEXT}>
                      <span style={l.checked ? struck : undefined}>
                        <Highlight text={l.text} q={q} />
                      </span>{' '}
                      {l.due && <DueChip date={l.due} done={l.checked} />}
                    </Box>
                  </Box>
                ) : l.type === 'heading' ? (
                  <Typography key={i} variant="body2" sx={{ fontFamily: NOTE_FONT, fontWeight: 600, color: 'text.primary' }} noWrap>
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
          {inImage && (
            <Typography variant="caption" color="textSecondary" sx={{ display: 'block', mt: 0.5 }}>
              🖼 {tx('In image: {text}', { text: <Highlight text={inImage} q={q} /> })}
            </Typography>
          )}
          {locked && (
            <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center', mt: 0.5, color: 'text.secondary' }}>
              <LockOutlined fontSize="small" />
              <Typography variant="body2">{t('Locked')}</Typography>
            </Stack>
          )}
          {note.permission && note.permission !== 'owner' && (
            <Typography variant="caption" color="textSecondary" sx={{ display: 'block', mt: 0.5, textAutospace: 'normal' }}>
              {note.owner_name ? t('Shared by {name}', { name: note.owner_name }) : t('Shared')}
              {note.permission === 'view' && (
                <>
                  {' · '}
                  <span style={{ whiteSpace: 'nowrap' }}>{t('view only')}</span>
                </>
              )}
            </Typography>
          )}
          {(cardLabels.length > 0 || rings) && (
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, mt: 1 }}>
              {rings && (
                <Chip
                  size="small"
                  variant="outlined"
                  icon={rang ? <AlarmOnOutlined /> : <AlarmOutlined />}
                  label={<DateText text={reminderTime(rings, today) || t('Reminder')} end={repeats && <RepeatMark />} />}
                  title={rang ? t('{date} (passed)', { date: dateTime(note.reminder_at) }) : dateTime(note.reminder_at)}
                  sx={rang ? passedChip : reminderChip}
                />
              )}
              {cardLabels.slice(0, LABELS_SHOWN).map(([label, shown]) => (
                <Chip key={label} size="small" variant="outlined" icon={colorOf(label, labelColors) ? <ColorDot color={colorOf(label, labelColors)} size={8} /> : <LabelOutlined />} label={shown} title={pathOf(label)} sx={metaChip} />
              ))}
              {moreLabels.length > 0 && <Chip size="small" variant="outlined" label={`+${num(moreLabels.length)}`} title={commas(moreLabels.map(([, shown]) => shown))} sx={metaChip} />}
            </Box>
          )}
          <Box sx={done ? FACTS_DONE : FACTS}>
            <span>{caption ?? friendlyDate(editedAt(note))}</span>
            {files > 0 && (
              <Mark name={tn(files, '{n} file', '{n} files')} n={files > 1 && files}>
                <AttachFileRounded sx={{ transform: 'rotate(45deg)' }} />
              </Mark>
            )}
            {comments && note.comment_count > 0 && (
              <Mark name={tn(note.comment_count, '{n} comment', '{n} comments')} n={note.comment_count}>
                <ChatBubbleOutlineRounded />
              </Mark>
            )}
            {note.collaborator_count > 0 && (
              <Mark name={t('Shared')}>
                <PeopleOutline />
              </Mark>
            )}
            {note.created_by_app && (
              <Mark name={t('Added by {name}', { name: madeBy(note.created_by_app, user) })}>
                <SmartToyOutlined />
              </Mark>
            )}
            {note.archived && !archiveView && (
              <Mark name={t('Archived', { ctx: 'state' })}>
                <ArchiveOutlined />
              </Mark>
            )}
            {note.dirty && !caption && <span className="unsent">{`\u00a0· ${t('not synced')}`}</span>}
          </Box>
        </CardContent>
      </CardActionArea>
    </Card>
      {(tools || done) && !side && (
        <Box sx={OVER}>
          {tools && (
            <ErrorBoundary fallback={() => null}>
              <Suspense fallback={null}>
                <CardTools note={note} archiveView={archiveView} onAction={onAction} />
              </Suspense>
            </ErrorBoundary>
          )}
          {done && (
            <Button size="small" startIcon={<Check />} onClick={() => onAction('done', note)} sx={DONE}>
              {t('Done')}
            </Button>
          )}
        </Box>
      )}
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
            <Typography variant="subtitle1" sx={TITLE}>
              {(!note.locked && typeof note.title === 'string' && note.title) || t('Untitled')}
            </Typography>
            <Typography variant="body2" color="textSecondary" sx={{ mt: 0.5 }}>
              {t("Couldn't show content")}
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
