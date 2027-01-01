import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Box, GlobalStyles, IconButton, InputBase, Tooltip } from '@mui/material';
import { alpha } from '@mui/material/styles';
import ArrowBack from '@mui/icons-material/ArrowBack';
import KeyboardArrowDown from '@mui/icons-material/KeyboardArrowDown';
import KeyboardArrowUp from '@mui/icons-material/KeyboardArrowUp';
import { modalOpen, useBackToClose } from '../../../backstack';
import { useScroller } from '../../../components/pane';
import { num, t } from '../../../i18n';
import { isEnter, isEscape } from '../../../keys';
import { DUR, EASE, transition } from '../../../motion';
import { focusPage, usedLast } from '../../../motion/focus';
import { useLatest } from '../../../useLatest';
import { finder } from './finder';
import { paintSx } from './show';
import { VIEWS } from './views';

const PAUSE = 80; // ms: a new letter within this is still the same typing
const SMALL = 'inset(0 0 0 70% round 28px)';
// Large text on a small screen: the number stands under the words, or there would be no room for these.
const STACKED = {
  display: 'block',
  '& .MuiInputBase-root': { display: 'block', fontSize: 'max(16px, .85rem)' },
  '& input': { display: 'block', height: '1.25em', p: 0 },
  '& [role=status]': { px: 0, minHeight: '1.15em', fontSize: 'max(11px, .6rem)', lineHeight: 1.15 },
};

/**
 * Finds words in the open note. It lies over the note's own bar for as long as it is open.
 *   words    what was selected in the note when it was opened: it looks for that
 *   editor   what the note is open in (one of VIEWS), refs: the ways to those, ready: changes with the rich editor
 *   content  the note's text
 *   paper    the colour of the bar
 *   picking  a list of notes to link to is open where someone writes: Escape there is for that first
 *   onFlash  marks a place in the Markdown for a moment: [start, end]
 */
export default function FindBar({ open, words, editor, refs, ready, content, paper, picking, onClose, onFlash }) {
  const [q, setQ] = useState('');
  const [was, setWas] = useState(false);
  if (was !== open) {
    setWas(open);
    if (open && words) setQ(words); // (else what was looked for the last time)
  }
  const [found, setFound] = useState(null);
  const scroller = useScroller();
  const bar = useRef(null);
  const field = useRef(null);
  const finds = useRef(null);
  const latest = useLatest({ q, words, onFlash });

  // (In the tap that opened it: only then does an iPhone bring up its keyboard.)
  useLayoutEffect(() => {
    if (!open) return;
    field.current.focus({ preventScroll: true });
    field.current.select();
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const view = VIEWS[editor](refs, () => finds.current?.changed(latest.current.q));
    if (!view) return undefined; // (the editor is still on its way)
    const { current: now } = latest;
    const mine = (finds.current = finder({ view, selected: !!now.words, bar: bar.current, scroller, onFound: setFound, onFlash: (place) => latest.current.onFlash(place) }));
    mine.look(now.q, 0);
    return () => {
      finds.current = null;
      mine.stop();
    };
  }, [open, editor, ready, refs, scroller, latest]);
  useEffect(() => {
    if (editor === 'source') finds.current?.changed(latest.current.q); // (a field doesn't say so itself when a text from elsewhere is put in it)
  }, [editor, content, latest]);

  const type = (e) => {
    setQ(e.target.value);
    finds.current?.look(e.target.value, PAUSE);
  };
  const close = () => {
    onClose();
    const on = document.activeElement;
    if (on !== document.body && !bar.current.contains(on)) return; // someone is writing in the note
    on.blur();
    // With a keyboard at hand people go on writing where they are. On a phone that would only bring its keyboard up again.
    const goOn = usedLast() === 'keys' || !matchMedia('(pointer: coarse)').matches;
    if (!finds.current?.leave(goOn) || document.activeElement === document.body) focusPage();
  };
  useBackToClose(open, close);
  const leave = useLatest(close);
  // Escape closes this first, wherever the focus is in the note. (Before the note's own keys hear of it.)
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (!isEscape(e) || modalOpen() || e.target.closest?.('#list-pane, #beside-note') || (picking && !bar.current.contains(e.target))) return;
      e.preventDefault();
      e.stopPropagation();
      leave.current();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open, leave, picking]);

  const none = !found?.count;
  const step = (by) => finds.current?.step(by);
  // Who goes on with a finger has done with typing: without the keyboard there is twice as much of the note to see.
  const press = (by) => {
    if (usedLast() === 'touch') field.current.blur();
    step(by);
  };
  const arrow = (label, keys, by, Icon) => (
    <Tooltip title={`${label} (${keys})`}>
      <span>
        <IconButton color="inherit" aria-label={label} disabled={none} onClick={() => press(by)} sx={{ minWidth: { xs: 44, sm: 48 }, '@media (max-width: 359px)': { minWidth: 40, px: 0.5 } }}>
          <Icon />
        </IconButton>
      </span>
    </Tooltip>
  );
  return (
    <Box
      ref={bar}
      role="search"
      aria-label={t('Find in note')}
      inert={!open}
      onMouseDown={(e) => e.target !== field.current && e.preventDefault()} // (the field keeps the focus)
      sx={{
        position: 'absolute',
        inset: 0,
        zIndex: 2, // (the number of comments on its button has 1)
        pt: { xs: 'calc(4px + env(safe-area-inset-top))', sm: 'calc(8px + env(safe-area-inset-top))' },
        pb: { xs: '4px', sm: '8px' },
        pl: 'calc(8px + var(--edge-l))',
        pr: 'calc(8px + var(--edge-r))',
        bgcolor: paper,
        display: 'flex',
        // (Visible at once: what isn't can't be given the focus.)
        transition: transition(open ? 'opacity' : ['opacity', 'visibility'], DUR.short3, EASE.linear),
        ...(open ? { '@starting-style': { opacity: 0 } } : { opacity: 0, visibility: 'hidden' }),
      }}
    >
      <GlobalStyles styles={paintSx} />
      <Box
        sx={{
          flex: 1,
          minWidth: 0,
          maxWidth: 860,
          mx: 'auto',
          display: 'flex',
          alignItems: 'center',
          containerType: 'inline-size',
          borderRadius: '28px',
          bgcolor: (th) => alpha(th.palette.text.primary, 0.08),
          // It grows out of the menu it was opened from, at the end of the bar.
          transition: `${transition('clip-path', open ? DUR.medium1 : DUR.short4, EASE.emphasized)}`,
          clipPath: open ? 'inset(0 0 0 0 round 28px)' : SMALL,
          '@starting-style': { clipPath: SMALL },
          '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
        }}
      >
        <IconButton color="inherit" aria-label={t('Close search')} onClick={close}>
          <ArrowBack />
        </IconButton>
        <Box sx={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', '@container (max-width: 17rem)': STACKED }}>
          <InputBase
            inputRef={field}
            value={q}
            onChange={type}
            onKeyDown={(e) => {
              if (!isEnter(e)) return;
              e.preventDefault();
              step(e.shiftKey ? -1 : 1);
            }}
            placeholder={t('Find in note')}
            sx={{ flex: 1, minWidth: 0, fontSize: 'max(16px, 1rem)' }}
            inputProps={{ 'aria-label': t('Find in note'), type: 'text', enterKeyHint: 'search', autoComplete: 'off', autoCapitalize: 'none', spellCheck: false }}
          />
          <Box role="status" sx={{ px: 1, typography: 'body2', opacity: 0.8, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>
            {found && (none ? t('No matches') : t('{n} of {total}', { n: num(found.now), total: num(found.count) }))}
            {found?.text && (
              <Box component="span" sx={{ position: 'absolute', width: '1px', height: '1px', overflow: 'hidden', clipPath: 'inset(50%)' }}>
                {`, ${found.text}`}
              </Box>
            )}
          </Box>
        </Box>
        {arrow(t('Previous match'), 'Shift+Enter', -1, KeyboardArrowUp)}
        {arrow(t('Next match'), 'Enter', 1, KeyboardArrowDown)}
      </Box>
    </Box>
  );
}
