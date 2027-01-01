import { useEffect, useState } from 'react';
import { Button, Snackbar } from '@mui/material';
import { aboveBar, besideRail } from './edges';
import { useShell } from './shell';

/** Whether the person is in another window or tab. (Focus that goes into a module's frame leaves this window, too, but they are still here.) */
function useLeft() {
  const [left, setLeft] = useState(false);
  useEffect(() => {
    // (Right after it: only then every browser says where the focus went.)
    const leave = () => setTimeout(() => setLeft(!document.hasFocus() && document.activeElement?.tagName !== 'IFRAME'));
    const back = () => setLeft(false);
    window.addEventListener('blur', leave);
    window.addEventListener('focus', back);
    return () => {
      window.removeEventListener('blur', leave);
      window.removeEventListener('focus', back);
    };
  }, []);
  return left;
}

/** A short message at the bottom of the screen. msg: { text, action: { label, onClick, stays: ms }, shown, key }, or null.
 *  shown: it goes on here after another Toast, so it doesn't come in again. above: over the offer of a new version. */
export default function Toast({ msg, onClose, anchorOrigin, above }) {
  const { rail } = useShell();
  const left = useLeft();
  return (
    <Snackbar
      key={msg?.key}
      open={!!msg}
      transitionDuration={msg?.shown ? 0 : undefined}
      anchorOrigin={anchorOrigin}
      autoHideDuration={left ? null : msg?.action?.stays || (msg?.action ? 5000 : 3500)} // (it waits for who left)
      disableWindowBlurListener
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
      sx={{ bottom: aboveBar(above && !anchorOrigin ? 156 : 96), ...(anchorOrigin ? { right: { sm: 'calc(24px + var(--edge-r))' } } : besideRail(rail)) }}
    />
  );
}
