// What the export and import dialogs have in common.
import { useState } from 'react';
import { Box, Button, Dialog, DialogActions, Stack, Typography } from '@mui/material';
import LockGate, { GATE_TITLE } from '../components/LockGate';
import { t, tn } from '../i18n';
import JobBar from './JobBar';

const FEW = 5;
/** One thing that was left out: a sentence, what can be done about it, and the names of the files. */
export function LeftOut({ children, names = [], action }) {
  const [all, setAll] = useState(false);
  const shown = all || names.length <= FEW + 1 ? names : names.slice(0, FEW);
  return (
    <Box component="li" sx={{ listStyle: 'none', borderLeft: 3, borderColor: 'divider', pl: 1.5 }}>
      <Typography variant="body2">{children}</Typography>
      {shown.length > 0 && (
        <Box component="ul" sx={{ m: 0, mt: 0.5, p: 0, maxHeight: 160, overflowY: 'auto' }}>
          {shown.map((name, i) => (
            <Typography key={i} component="li" variant="caption" color="textSecondary" sx={{ display: 'block', overflowWrap: 'anywhere' }}>
              {name}
            </Typography>
          ))}
        </Box>
      )}
      {shown.length < names.length && (
        <Button size="small" onClick={() => setAll(true)} sx={{ ml: -1, px: 1, minHeight: 40 }}>
          {tn(names.length, 'Show all {n}', 'Show all {n}')}
        </Button>
      )}
      {action}
    </Box>
  );
}
export const LeftOutList = ({ children }) => (
  <Stack component="ul" spacing={2} sx={{ m: 0, p: 0 }}>
    {children}
  </Stack>
);

/** How far a job is: a bar, and what it is doing. */
export function Progress({ progress, text }) {
  return (
    <Box sx={{ pt: 1 }}>
      <JobBar progress={progress} aria-label={text} />
      <Typography color="textSecondary" sx={{ mt: 1.5, fontVariantNumeric: 'tabular-nums' }}>
        {text}
      </Typography>
    </Box>
  );
}

/** Asks for the PIN or passphrase, over the dialog. */
export function UnlockDialog({ open, onClose, onUnlock }) {
  return (
    <Dialog open={open} onClose={onClose} aria-labelledby={GATE_TITLE}>
      <LockGate title={t('Unlock your notes')} onUnlock={onUnlock} />
      <DialogActions>
        <Button color="inherit" onClick={onClose}>
          {t('Cancel')}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
