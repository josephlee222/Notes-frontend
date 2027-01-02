import { useId, useState } from 'react';
import { Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, ListItemButton, ListItemText, Radio, Typography } from '@mui/material';
import { prepareFont } from '../../fonts/load';
import { t } from '../../i18n';
import { DUR, EASE } from '../../motion';
import { useLatest } from '../../useLatest';
import { arrowKeys } from '../arrowKeys';
import { picture } from '../picture';
import { awaitFont, useAwaited } from './awaited';
import FontName from './FontName';
import { FONT_KINDS } from './fontWords';

// (A font that is here already, or comes at once, needs no sign of waiting.)
const waitingSx = { flexShrink: 0, ml: 2, '@keyframes waiting': { from: { opacity: 0 } }, animation: `waiting ${DUR.short3}ms ${EASE.linear} 150ms backwards` };
// (A long name of wide letters: with large text it has no room on a small phone, least of all beside that sign.)
const WIDE = { '& .MuiListItemText-primary': { fontSize: 'min(1rem, 6.5cqi)' } };

/**
 * The fonts to choose from, each written in itself. It closes with the choice, once the font is there: until then everything
 * stays as it is.
 *   of       what it is the font of, 'font' or 'noteFont' in appearance.js
 *   ids      of fonts/list.js, and 'app' for the one of the app. value: the chosen one
 *   say      shows a message on the page, when this one was closed before its font came or didn't
 */
export default function FontPicker({ open, title, of, ids, value, onPick, onClose, say }) {
  const id = useId();
  const waiting = useAwaited(of);
  const [failed, setFailed] = useState(null);
  const showing = useLatest(open);
  const close = () => {
    setFailed(null);
    onClose();
  };
  const pick = async (font) => {
    const wanted = awaitFont(of, font);
    setFailed(null);
    const ready = await prepareFont(font).then(() => true, () => false);
    if (!wanted()) return;
    if (ready) {
      onPick(font);
      if (showing.current) close();
    } else (showing.current ? setFailed : say)(t("Couldn't load font. Check your internet connection."));
  };
  const chosen = waiting ?? value;
  return (
    <Dialog open={open} onClose={close} fullWidth maxWidth="xs" aria-labelledby={id}>
      <DialogTitle id={id}>{title}</DialogTitle>
      <DialogContent sx={{ px: 0, pb: 0 }}>
        <div role="radiogroup" aria-labelledby={id} onKeyDown={arrowKeys()} style={{ containerType: 'inline-size' }}>
          {ids.map((font) => (
            <ListItemButton
              key={font}
              role="radio"
              aria-checked={font === chosen}
              aria-busy={font === waiting || undefined}
              tabIndex={font === chosen ? 0 : -1}
              autoFocus={font === value}
              onClick={() => pick(font)}
              sx={{ minHeight: 56, py: 0.5, pl: 1.75, pr: 2, borderRadius: 0 }}
            >
              <Radio checked={font === chosen} sx={{ mr: 0.5 }} {...picture} />
              <ListItemText primary={<FontName id={font} />} secondary={FONT_KINDS[font] && t(FONT_KINDS[font])} sx={{ my: 0, ...(font === 'opendyslexic' && WIDE) }} />
              {font === waiting && <CircularProgress size={20} aria-hidden sx={waitingSx} />}
            </ListItemButton>
          ))}
        </div>
      </DialogContent>
      <DialogActions sx={{ flexWrap: 'wrap' }}>
        {/* (Not a Toast: that would lie over the button. Large text on a phone has a line of its own.) */}
        <Typography role="alert" variant="body2" color="error" sx={{ flex: '1 1 10rem', minWidth: 0, pl: 2, pr: 1, overflowWrap: 'anywhere' }}>
          {failed}
        </Typography>
        <Button color="inherit" onClick={close}>
          {t('Close')}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
