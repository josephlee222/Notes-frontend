import { Button, Snackbar } from '@mui/material';
import { aboveBar, besideRail } from './edges';
import { useShell } from './shell';

/** A short message at the bottom of the screen. msg: { text, action: { label, onClick, stays: ms }, shown, key }, or null.
 *  shown: it goes on here after another Toast, so it doesn't come in again. */
export default function Toast({ msg, onClose, anchorOrigin }) {
  const { rail } = useShell();
  return (
    <Snackbar
      key={msg?.key}
      open={!!msg}
      transitionDuration={msg?.shown ? 0 : undefined}
      anchorOrigin={anchorOrigin}
      autoHideDuration={msg?.action?.stays || (msg?.action ? 5000 : 3500)}
      onClose={(_, reason) => reason !== 'clickaway' && onClose()}
      message={msg?.text}
      action={
        msg?.action && (
          <Button
            color="primary"
            onMouseDown={(e) => e.preventDefault()} // the caret stays where it is, and a phone's keyboard open
            onClick={() => {
              msg.action.onClick();
              onClose();
            }}
          >
            {msg.action.label}
          </Button>
        )
      }
      sx={{ bottom: aboveBar, ...(anchorOrigin ? { right: { sm: 'calc(24px + var(--edge-r))' } } : besideRail(rail)) }}
    />
  );
}
