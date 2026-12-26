import { useState } from 'react';
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, Typography } from '@mui/material';
import { t } from '../i18n';
import { lazyDialog } from '../lazyDialog';

const ExportDialog = lazyDialog(() => import('../backup/ExportDialog'));

/** Asked before notes and files that only this device has are deleted from it (signing out, signing in as someone else):
 *  to go back, to save them first (notes in an export, files one by one: onFiles shows them), or to go on. */
export default function UnsentNotesDialog({ open, title, text, notes, files, action, onCancel, onFiles, onContinue }) {
  // Closed, it fades out with the words and buttons it had.
  const [shown, setShown] = useState({});
  const [exporting, setExporting] = useState(false);
  if (open && (shown.text !== text || shown.title !== title)) setShown({ title, text, notes, files });
  return (
    <Dialog open={open} onClose={onCancel}>
      <DialogTitle>{shown.title}</DialogTitle>
      <DialogContent>
        <Typography color="textSecondary">{shown.text}</Typography>
      </DialogContent>
      <DialogActions sx={{ flexWrap: 'wrap', rowGap: 1 }}>
        <Button color="inherit" onClick={onCancel}>
          {t('Cancel')}
        </Button>
        {shown.files > 0 && onFiles && (
          <Button color="inherit" onClick={onFiles}>
            {t('Show files')}
          </Button>
        )}
        {shown.notes > 0 && (
          <Button color="inherit" onClick={() => setExporting(true)}>
            {t('Export first')}
          </Button>
        )}
        <Button variant="contained" color="error" onClick={onContinue}>
          {action}
        </Button>
      </DialogActions>
      <ExportDialog open={open && exporting} onClose={() => setExporting(false)} leaving />
    </Dialog>
  );
}
