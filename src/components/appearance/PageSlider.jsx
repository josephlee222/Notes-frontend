import { useCallback, useRef } from 'react';
import { Slider } from '@mui/material';
import { useForkRef } from '@mui/material/utils';

/**
 * Material's slider for a page that scrolls. That one goes to where a finger touches it, also one that only wants to scroll on.
 * This one waits for a tap, or for the finger to go sideways.
 */
export default function PageSlider({ ref, sx, ...props }) {
  const finger = useRef(null); // the one on it: { id, x, y } of where it came down, and `given`: the slider has it now

  const hold = useCallback((el) => {
    // (An iPhone would still begin to scroll when the finger strays from the line.)
    const stay = (e) => finger.current?.given && e.preventDefault();
    // (A tablet tells of its pen in two ways, and the slider would go to it at once by this one.)
    const quiet = (e) => e.stopPropagation();
    el.addEventListener('touchmove', stay, { passive: false });
    el.addEventListener('touchstart', quiet, { capture: true, passive: true });
    return () => {
      el.removeEventListener('touchmove', stay);
      el.removeEventListener('touchstart', quiet, true);
    };
  }, []);

  const tell = (e, type, x) => {
    const { pointerId, pointerType, isPrimary, clientY } = e.nativeEvent;
    e.currentTarget.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId, pointerType, isPrimary, clientX: x, clientY, button: 0, buttons: 1 }));
  };
  // The finger is the slider's now: it hears of it here for the first time, and goes on by itself.
  const give = (e) => {
    finger.current = { id: e.pointerId, x: e.clientX, given: true };
    tell(e, 'pointerdown', e.clientX);
  };
  const down = (e) => {
    const now = finger.current;
    if (e.pointerType === 'mouse' || (now?.given && now.id === e.pointerId)) return; // (a pen scrolls too)
    e.preventDefault(); // (so the slider lets it be)
    if (!now?.given || e.isPrimary) finger.current = { id: e.pointerId, x: e.clientX, y: e.clientY }; // (or it is a second finger)
  };
  const move = (e) => {
    const from = finger.current;
    if (from?.id !== e.pointerId || from.given) return;
    const mx = Math.abs(e.clientX - from.x);
    const my = Math.abs(e.clientY - from.y);
    if (my > 10 && my > mx) finger.current = null;
    else if (mx > 6 && mx > my) give(e);
  };
  const up = (e) => {
    if (finger.current?.id !== e.pointerId) return;
    if (!finger.current.given) give(e);
    finger.current = null;
  };
  const cancel = (e) => {
    const from = finger.current;
    if (from?.id !== e.pointerId) return;
    finger.current = null;
    if (from.given) tell(e, 'pointerup', from.x); // (a call comes in, say.) What it came to counts: the slider would wait for more.
  };

  const press = (e) => e.preventDefault(); // (or a mouse that strays from the line selects the words around it, in Safari)

  return <Slider {...props} ref={useForkRef(ref, hold)} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={cancel} onMouseDown={press} sx={{ touchAction: 'pan-y', ...sx }} />;
}
