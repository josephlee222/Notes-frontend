import { useEffect, useRef } from 'react';
import Fade from '@mui/material/Fade';
import { bar } from '../../notes-sdk.js';

/**
 * What MUI fades in under each menu, dialog and drawer, and so the place to cover the app bar while one is open (bar.cover in the SDK). A press
 * on the bar or the back button closes the one on top, as Escape does.
 */
export function Covering({ in: open, ownerState, children, ...props }) {
  const mark = useRef(null);
  const look = ownerState?.invisible ? 'clear' : 'dim';
  useEffect(() => {
    if (!open) return undefined;
    // (Through the key, so that the one on top decides: one with a question in it may ask first, or stay.)
    return bar.cover(look, () => mark.current?.parentElement?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })));
  }, [open, look]);
  return (
    <>
      <span ref={mark} hidden />
      <Fade in={open} {...props}>
        {children}
      </Fade>
    </>
  );
}
