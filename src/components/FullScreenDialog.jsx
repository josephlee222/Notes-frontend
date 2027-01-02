import { useCallback, useId, useState } from 'react';
import { AppBar, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, Toolbar, Typography } from '@mui/material';
import ArrowBack from '@mui/icons-material/ArrowBack';
import Close from '@mui/icons-material/Close';
import { usePhone } from './usePhone';
import { t } from '../i18n';
import { TAILS } from '../noteText';

const FIELD = 'input, textarea, [contenteditable=true]';
// With large text (in rem, a phone is this narrow only then): where the longest word of the title has no room beside the
// bar's buttons, they go on in a second row. (keep-all: a Japanese word counts as one too. The way back, 72px at most, stays
// beside the title. Not a media query: there a rem is the browser's own text size, whatever the page's is.)
const LARGE_TEXT = '@container (max-width: 18rem)';
// CLAMPED_TAILS of noteText.js twice: the title's lines are lower than others that are cut off after two.
const LOW_TAILS = { pb: 'calc(2 * var(--tails, 0px))', mb: 'calc(-2 * var(--tails, 0px))' };

// Its place is the screen less what an on-screen keyboard covers, where the browser doesn't make room for that itself
// (iPhone and iPad: keyboardInset.js). In the home screen app the height is that of viewport.css.
const placeSx = {
  '--page-h': '100%',
  '@media (display-mode: standalone)': { '--page-h': 'var(--app-h)' },
  height: 'calc(var(--page-h) - var(--kb-inset, 0px) - var(--kb-top, 0px))',
  mt: 'var(--kb-top, 0px)',
};
// (Its colour goes on under the keyboard, which may have round corners. What is behind it isn't darkened: a light page
// coming in over a light page would go through grey.)
const pageSx = { '& .MuiBackdrop-root': { bgcolor: 'transparent' }, '& .MuiDialog-container': placeSx, '& .MuiDialog-paper': { boxShadow: (theme) => `0 50vh ${theme.palette.background.default}` } };
// A dialog keeps clear of the camera of a phone held sideways, where there is also little height to give away. What scrolls
// in it keeps enough of it for a field, above a keyboard too: where the rest leaves less, the dialog scrolls as a whole,
// behind its buttons.
const dialogSx = {
  '& .MuiDialog-container': { ...placeSx, pl: 'var(--edge-l)', pr: 'var(--edge-r)' },
  '@media (max-height: 480px)': {
    '& .MuiDialog-container': { pb: 'env(safe-area-inset-bottom)' },
    '& .MuiDialog-paper': { '--_dialogMargin': '8px', scrollPadding: '0 0 64px' },
    '& .MuiDialogContent-root': { minHeight: 88 },
    '& .MuiDialogActions-root': { position: 'sticky', bottom: 0, zIndex: 1, background: 'inherit' },
  },
};

/**
 * A window with more in it than a question. On phones it is a page of its own: a bar with the way out on the left and the
 * main action on the right, and what is in it scrolls under the bar. On wider screens it is a dialog with its title at the
 * top and its buttons below.
 *
 *   title      what it is; screen readers hear it too. subtitle: a small line under it
 *   back()     an arrow stands in the place of the X: to the window that this one belongs to
 *   tools      buttons beside the title
 *   action     the main thing to do here: the props of a Button (form: the id of the one it sends), with `label` and maybe
 *              `short`, the word for it in the bar
 *   others     more buttons: below on the left in a dialog, after the content on a phone
 *   closeText  the word on the dialog's button that closes it; without one the dialog has an X at the top
 *   page       it is a page on wide screens too. bar: a dialog there, but with the bar
 *   bare       the content is laid out by whoever gives it: what is to scroll in it is a DialogContent
 *   dividers, contentSx, paperSx   what a dialog's parts are given
 */
export default function FullScreenDialog({ open, onClose, title, subtitle, back, tools, action, others, closeText, page, bar, bare, dividers, contentSx, paperSx, children, ...dialog }) {
  const phone = usePhone() || !!page;
  const id = useId();
  const [scrolled, setScrolled] = useState(false);
  // When a keyboard takes room (or the phone is turned), the field that is typed in stays in view.
  const paper = useCallback((el) => {
    const room = new ResizeObserver(() => {
      const field = document.activeElement;
      if (el.contains(field) && field.matches(FIELD)) field.scrollIntoView({ block: 'nearest' });
    });
    room.observe(el);
    return () => room.disconnect();
  }, []);
  const { label, short, ...main } = action || {};
  const name = (
    <>
      {title}
      {subtitle && (
        <Typography component="span" variant="body2" color="textSecondary" noWrap={phone || bar} sx={{ display: 'block' }}>
          {subtitle}
        </Typography>
      )}
    </>
  );
  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullScreen={phone}
      fullWidth
      maxWidth="sm"
      aria-labelledby={id}
      sx={phone ? pageSx : dialogSx}
      slotProps={{ paper: { ref: paper, sx: paperSx, onScrollCapture: (e) => e.target.matches('.MuiDialogContent-root') && setScrolled(e.target.scrollTop > 4) } }}
      {...dialog}
    >
      {phone || bar ? (
        <AppBar position="static" component="div" className={scrolled ? 'scrolled' : undefined} sx={{ flexShrink: 0, zIndex: 1, containerType: 'inline-size', ...(phone && { pt: 'env(safe-area-inset-top)' }), ...(scrolled && { bgcolor: 'surface.scrolled' }) }}>
          <Toolbar sx={{ columnGap: 0.5, ...(subtitle && { py: 0.5 }), '@media (max-width: 359px)': { columnGap: 0, pr: 1.5 }, [LARGE_TEXT]: { flexWrap: 'wrap', justifyContent: 'flex-end', py: 0.5 } }}>
            <IconButton edge="start" color="inherit" aria-label={back ? t('Back') : t('Close')} onClick={back || onClose}>
              {back ? <ArrowBack /> : <Close />}
            </IconButton>
            {/* A long title goes on in a second, tighter line. */}
            <Typography id={id} variant="h6" component="h2" noWrap={!!subtitle} sx={{ ...(subtitle ? TAILS : LOW_TAILS), flex: 1, minWidth: 0, ml: 0.5, lineHeight: 1.2, '@media (max-width: 359px)': { ml: 0, fontSize: '1.125rem' }, ...(!subtitle && { display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', overflowWrap: 'anywhere', [LARGE_TEXT]: { flexBasis: 'min-content', maxWidth: 'calc(100% - 72px)', mr: 'auto', overflowWrap: 'break-word', wordBreak: 'keep-all' } }) }}>
              {name}
            </Typography>
            {tools}
            {action && (
              <Button variant="contained" type={main.form && 'submit'} {...main} sx={{ flexShrink: 0, ml: 0.5 }}>
                {short || label}
              </Button>
            )}
          </Toolbar>
        </AppBar>
      ) : (
        // (Only its heading is the name of the window, not the tools. Without an id of its own it would get the window's.)
        <DialogTitle id={`${id}row`} component="div" sx={{ display: 'flex', alignItems: 'center', gap: 1, ...((tools || !closeText) && { pr: 1.5, py: 1.25 }) }}>
          <Typography id={id} variant="h6" component="h2" sx={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>
            {name}
          </Typography>
          {tools}
          {!closeText && (
            <IconButton aria-label={t('Close')} onClick={onClose}>
              <Close />
            </IconButton>
          )}
        </DialogTitle>
      )}
      {bare ? (
        children
      ) : (
        <DialogContent dividers={!phone && dividers} sx={{ scrollPadding: '16px 0', ...(phone && { pt: 2, pb: 'calc(24px + env(safe-area-inset-bottom))' }), ...contentSx }}>
          {children}
          {phone && others && <Box sx={{ mt: 3, ml: -1 }}>{others}</Box>}
        </DialogContent>
      )}
      {!phone && closeText && (
        <DialogActions>
          {/* (In what is left: a long text beside them doesn't take the buttons' room.) */}
          {others && <Box sx={{ flex: 1 }}>{others}</Box>}
          <Button color="inherit" onClick={back || onClose}>
            {closeText}
          </Button>
          {action && (
            <Button variant="contained" type={main.form && 'submit'} {...main}>
              {label}
            </Button>
          )}
        </DialogActions>
      )}
    </Dialog>
  );
}
