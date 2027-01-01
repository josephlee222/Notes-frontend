import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Box, ButtonBase, Grow, IconButton, Paper, Tooltip } from '@mui/material';
import ContentCopyRounded from '@mui/icons-material/ContentCopyRounded';
import EditOutlined from '@mui/icons-material/EditOutlined';
import { useScroller } from '../../components/pane';
import { useShell } from '../../components/shell';
import { t } from '../../i18n';
import { isEscape } from '../../keys';
import { canOpen } from '../../markdown/addresses';
import { reducedMotion, TIMING } from '../../motion';
import { useLatest } from '../../useLatest';
import { copiedAddress, followLinks, noteIdIn, place, shownAddress } from './atLink';

const KEYBOARD = 80; // px: less is the browser's own bar, which comes and goes while the page is scrolled
const CUT = { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' };

/** The address on one line. Where it is too long the end goes first (onto a line that isn't seen, when there is no room for a
 *  letter of it), and then the start of the site: its last part is what tells one from another. */
function Address({ site, rest }) {
  return (
    <Box component="span" sx={{ display: 'flex', flexWrap: 'wrap', height: '1.43em', minWidth: 0, overflow: 'hidden' }}>
      {/* (Left to right again by two characters: with an element for it Safari draws the dots over the letters.) */}
      {site && <Box component="span" sx={{ ...CUT, maxWidth: '100%', direction: 'rtl', fontWeight: 500, color: 'text.primary' }}>{`\u2066${site}\u2069`}</Box>}
      <Box component="span" dir="ltr" sx={{ ...CUT, flex: '1 1 1.25em', maxWidth: 'max-content', color: 'text.secondary' }}>
        {rest}
      </Box>
    </Box>
  );
}

/**
 * The bubble at the link that the caret is in: where it leads, with Open, Edit and Copy. It never takes the focus from the
 * text, so a phone's keyboard stays as it is. The page draws it once a link was touched, and from then on it follows the
 * caret by itself (see atLink.js).
 *   editor, link  the rich editor, and what gives the link at its caret
 *   now()         whether to show at the link the caret is in already (not when it was typed just now), or the <a> tapped
 *   titleOf(id)   the title of a note that is here, for a link to one; onNote(id) opens it
 */
export default function LinkBubble({ editor, link, now, onEdit, titleOf, onNote }) {
  const { toast } = useShell();
  const scroller = useScroller();
  const box = useRef(null);
  const paper = useRef(null);
  const follow = useRef(null);
  const [at, setAt] = useState(null); // the link; it stays while the bubble goes out
  const [open, setOpen] = useState(false);
  const noteOf = (href) => {
    const id = noteIdIn(href);
    return id && titleOf(id) ? id : undefined;
  };
  const latest = useLatest({
    link,
    now,
    open(href) {
      const note = noteOf(href);
      if (note) onNote(note);
      else if (canOpen(href)) window.open(href, '_blank', 'noopener,noreferrer');
    },
  });

  useEffect(() => {
    const following = followLinks(editor, {
      link: (begin) => latest.current.link(begin),
      open: (href) => latest.current.open(href),
      show(next) {
        if (next) setAt(next);
        setOpen(!!next);
      },
      now: latest.current.now(),
      keeps: () => !!box.current?.contains(document.activeElement),
    });
    follow.current = following;
    return following.stop;
  }, [editor, latest]);

  // The text around it can change its height (someone else writes, a picture loads, the phone is turned), and a keyboard
  // can come up over it.
  useLayoutEffect(() => {
    if (!open || !at) return undefined;
    const { view } = editor;
    const put = (scrolls) => !view.isDestroyed && (paper.current.style.transformOrigin = place(box.current, view, at, scrolls && scroller));
    put(true);
    const watch = new ResizeObserver(() => put());
    watch.observe(view.dom);
    const screen = window.visualViewport;
    let height = screen?.height;
    const resized = () => {
      const less = height - screen.height;
      if (Math.abs(less) < KEYBOARD) return;
      height = screen.height;
      requestAnimationFrame(() => box.current && put(less > 0)); // (after keyboardInset.js has measured it)
    };
    screen?.addEventListener('resize', resized);
    return () => {
      watch.disconnect();
      screen?.removeEventListener('resize', resized);
    };
  }, [editor, open, at, scroller]);

  if (!at) return null;
  const { href } = at;
  const note = noteOf(href);
  const address = <Address {...(note ? { site: titleOf(note) } : shownAddress(href))} />;
  const hide = () => follow.current.hide();
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(copiedAddress(href)); // (there is no clipboard where the app isn't on https)
      toast(t('Copied'));
    } catch {
      toast(t("Couldn't copy"));
    }
  };
  const part = { display: 'flex', alignItems: 'center', gap: 1.5, minWidth: 0, height: 44, pl: 1.5, pr: 1.25, borderRadius: '12px', typography: 'body2', textAlign: 'start' };
  return (
    <Box ref={box} sx={{ position: 'absolute', zIndex: 1, width: 'max-content', maxWidth: 'min(100% + 24px, 440px)' }}>
      <Grow key={at.id} in={open} appear timeout={reducedMotion() ? 0 : TIMING.menu} onExited={() => setAt(null)}>
        <Paper
          ref={paper}
          role="group"
          aria-label={t('Link')}
          elevation={4}
          onMouseDown={(e) => e.preventDefault()} // the caret stays in the text
          onKeyDown={(e) => {
            if (!isEscape(e)) return;
            e.stopPropagation(); // (the page would close the note)
            editor.view.focus();
            hide();
          }}
          sx={{ display: 'flex', p: 0.5, borderRadius: '16px', outline: (theme) => theme.palette.mode === 'dark' && `1px solid ${theme.palette.divider}`, '& .MuiIconButton-root': { width: 44, minWidth: 44, height: 44, minHeight: 44, borderRadius: '12px' }, '& .MuiIconButton-root svg': { fontSize: '1.25rem' } }}
        >
          {canOpen(href) ? (
            <ButtonBase
              component="a"
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => {
                hide();
                if (!note || e.ctrlKey || e.metaKey || e.shiftKey) return;
                e.preventDefault();
                onNote(note);
              }}
              sx={{ ...part, '&:hover': { bgcolor: 'action.hover' } }}
            >
              {address}
              <Box component="span" sx={{ color: 'primary.main', typography: 'button', whiteSpace: 'nowrap' }}>
                {t('Open')}
              </Box>
            </ButtonBase>
          ) : (
            <Box sx={part}>{address}</Box>
          )}
          <Tooltip title={t('Edit link')}>
            <IconButton onClick={() => onEdit(at.from)}>
              <EditOutlined />
            </IconButton>
          </Tooltip>
          <Tooltip title={t('Copy link')}>
            <IconButton onClick={copy}>
              <ContentCopyRounded />
            </IconButton>
          </Tooltip>
        </Paper>
      </Grow>
    </Box>
  );
}
