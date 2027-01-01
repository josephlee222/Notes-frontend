// What is said before a module that came from elsewhere is tried with the person's own notes: its code could pass on what it reads (model/from.js).
import { useId } from 'react';
import { Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle } from '@mui/material';
import { t } from 'notes-kit/react';

function Says({ open, close, title, text, children }) {
  const id = useId();
  return (
    <Dialog open={open} onClose={() => close()} fullWidth maxWidth="xs" aria-labelledby={`${id}-title`} aria-describedby={id}>
      <DialogTitle id={`${id}-title`}>{title}</DialogTitle>
      <DialogContent>
        <DialogContentText id={id} sx={{ overflowWrap: 'anywhere' }}>{text}</DialogContentText>
      </DialogContent>
      <DialogActions disableSpacing sx={{ flexWrap: 'wrap', gap: 1, '& > *': { whiteSpace: 'nowrap' } }}>{children}</DialogActions>
    </Dialog>
  );
}

/** It came out of the gallery. name: what had the code, which may be a part. */
export const NotWithThis = ({ open, close, name }) => (
  <Says {...{ open, close }} title={t('Not with this module')} text={t('The code of “{name}” is from somebody else and could pass on your notes. Install the module to use them.', { name })}>
    <Button autoFocus onClick={() => close()}>{t('Close')}</Button>
  </Says>
);

/** It came in a file, which may be their own. Closes with true when it is. */
export const IsItYours = ({ open, close, name }) => (
  <Says {...{ open, close }} title={t('Did you write it yourself?')} text={t('“{name}” came in a file. Code from somebody else could pass on your notes.', { name })}>
    <Button autoFocus color="inherit" onClick={() => close()}>{t('Use made-up notes')}</Button>
    <Button variant="contained" onClick={() => close(true)}>{t('Yes, I did')}</Button>
  </Says>
);
