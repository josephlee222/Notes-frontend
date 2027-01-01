// A button that has the focus still when what it began is done: one that is disabled meanwhile loses it, and who goes on with the keyboard is at the top again.
import { Button, CircularProgress } from '@mui/material';

export const BusyButton = ({ busy, startIcon, onClick, sx, ...rest }) => (
  <Button aria-busy={busy || undefined} startIcon={busy ? <CircularProgress size={18} color="inherit" /> : startIcon} onClick={() => busy || onClick()} {...rest} sx={[busy && { pointerEvents: 'none' }, sx].flat()} />
);
