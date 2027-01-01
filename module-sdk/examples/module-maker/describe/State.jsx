// The line that says how an answer is.
import { Box, Button, CircularProgress } from '@mui/material';
import { Icon, t } from 'notes-kit/react';
import { STATE_ICONS, stateLook } from '../ui/stateLook.js';
import { stateOf } from './stateOf.js';

/** of: what useAnswer() gives. */
export function State({ of, isChange }) {
  const { kind, text } = stateOf(of, isChange);
  const waits = !kind;
  return (
    <Box role="status" sx={{ mt: 1.5, ...(waits && { animation: 'wait 200ms linear 400ms backwards', '@keyframes wait': { from: { opacity: 0 } } }) }}>
      <Box sx={stateLook(kind)}>
        {waits && <CircularProgress size={18} color="inherit" aria-hidden sx={{ m: '2px', flex: 'none' }} />}
        {STATE_ICONS[kind] && <Icon of={STATE_ICONS[kind]} sx={{ fontSize: 22, flex: 'none' }} />}
        <Box component="span" sx={{ flex: 1, minWidth: 0 }}>{text}</Box>
        {of.failed && <Button size="small" color="inherit" onClick={of.again} sx={{ flex: 'none', mr: -1 }}>{t('Try again')}</Button>}
      </Box>
    </Box>
  );
}
