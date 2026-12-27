import { Dialog, DialogActions, DialogContent, DialogTitle, Typography } from '@mui/material';

/** A question over a window with something in it that would be lost. `children`: the buttons. onClose: back to the window. */
export default function Ask({ open, title, text, onClose, children }) {
  return (
    <Dialog open={open} onClose={onClose} maxWidth="xs">
      <DialogTitle>{title}</DialogTitle>
      <DialogContent>
        <Typography color="textSecondary">{text}</Typography>
      </DialogContent>
      <DialogActions>{children}</DialogActions>
    </Dialog>
  );
}
