import { useState } from 'react';
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle } from '@mui/material';
import { useShell } from '../../components/shell';
import { t } from '../../i18n';
import { useLatest } from '../../useLatest';

/**
 * A window that does something on the server and stays, with what went wrong, until that worked.
 *   run()    does it; what it rejects with is shown (as a toast if the window was closed meanwhile). Returning false
 *            means there is something to correct first.
 *   onGone() what it is about is no longer there (404): the list behind it is out of date
 *   action   the button's words; color="error" for what can't be taken back
 */
export default function ConfirmDialog({ open, onClose, title, action, color, disabled, run, onGone, children }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const { toast } = useShell();
  const showing = useLatest(open);
  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      if ((await run()) !== false) onClose();
    } catch (err) {
      if (showing.current) setError(err.message);
      else toast(err.message);
      if (err.status === 404) onGone?.();
    }
    setBusy(false);
  };
  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullWidth
      maxWidth="xs"
      aria-labelledby="confirm-title"
      slotProps={{ paper: { component: 'form', noValidate: true, onSubmit: submit }, transition: { onExited: () => setError('') } }}
    >
      <DialogTitle id="confirm-title" sx={{ overflowWrap: 'anywhere' }}>
        {title}
      </DialogTitle>
      <DialogContent>
        {children}
        {error && (
          <Alert severity="error" sx={{ mt: 2, borderRadius: '12px' }}>
            {error}
          </Alert>
        )}
      </DialogContent>
      <DialogActions sx={{ flexWrap: 'wrap', rowGap: 0.5, '& .MuiButton-root': { whiteSpace: 'nowrap' } }}>
        <Button color="inherit" onClick={onClose}>
          {t('Cancel')}
        </Button>
        <Button type="submit" variant="contained" color={color} disabled={busy || disabled}>
          {action}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
