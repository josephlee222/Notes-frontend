import { useState } from 'react';
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, Typography } from '@mui/material';
import { exportNotes } from '../backup';
import { t } from '../i18n';

/** Asked before notes that only this device has are deleted from it (signing out, signing in as someone else):
 *  to go back, to save them to a file first, or to go on. */
export default function UnsentNotesDialog({ open, title, text, action, onCancel, onContinue, onError }) {
  // Closed, it fades out with the words it had.
  const [shown, setShown] = useState(text);
  if (open && shown !== text) setShown(text);
  return (
    <Dialog open={open} onClose={onCancel}>
      <DialogTitle>{title}</DialogTitle>
      <DialogContent>
        <Typography color="textSecondary">{shown}</Typography>
      </DialogContent>
      <DialogActions sx={{ flexWrap: 'wrap', rowGap: 1 }}>
        <Button color="inherit" onClick={onCancel}>
          {t('Cancel')}
        </Button>
        <Button color="inherit" onClick={() => exportNotes().catch(() => onError?.(t('Export failed')))}>
          {t('Export first')}
        </Button>
        <Button variant="contained" color="error" onClick={onContinue}>
          {action}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
