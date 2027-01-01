// How an answer is, in one line.
import { Box, Button, CircularProgress } from '@mui/material';
import { Icon, t } from 'notes-kit/react';
import { STATE_ICONS, stateLook } from '../ui/stateLook.js';

/** { kind, text }. answer: what useAnswer() gives; isChange: of a project that is there. */
function stateOf({ answer, failed }, isChange) {
  if (failed) return { kind: 'error', text: t("Couldn't load this. Try again.") };
  if (!answer) return { text: t('Loading') };
  if (answer.why === 'asked') return { kind: 'warning', text: t('This is the request. Paste the answer to it here.') };
  if (answer.why) return { kind: 'warning', text: t('There is no module in this. Copy the whole answer.') };
  if (answer.rest) return { kind: 'warning', text: t('The answer was cut off') };
  if (answer.problems.some(({ level }) => level === 'error')) return { kind: 'error', text: t("It doesn't run yet") };
  return isChange && !answer.changes.length ? { kind: 'same', text: t('Nothing changes') } : { kind: 'good', text: t('It works') };
}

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
