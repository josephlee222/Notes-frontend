import { useEffect, useState } from 'react';
import { useLatest } from '../useLatest';

/** Whether `held` can be dropped on the label with this key ('': the top level): not on itself, what is in it, or where it is. */
export const takes = (held, key) => key !== (held.parent?.key ?? '') && key !== held.key && !key.startsWith(`${held.key}/`);

const placeOf = ({ target }) => (target.closest ? target : target.parentElement)?.closest('[data-drop]')?.dataset.drop;

/**
 * Dragging a label with the mouse onto another one, to nest it there. Places to drop it carry data-drop={key}, the top
 * level data-drop="". The page as a whole is listened to, only while a label is held: so nothing stays marked, and moving
 * from one element of a row to the next doesn't make it flicker. onDrop(label, key).
 * Returns { held, over, start(label) }; over is the key of the place that would take it if it was let go now, or null.
 */
export function useLabelDrag(onDrop) {
  const [held, setHeld] = useState(null);
  const [over, setOver] = useState(null);
  const drop = useLatest(onDrop);
  useEffect(() => {
    if (!held) return undefined;
    const place = (e) => {
      const key = placeOf(e);
      if (key === undefined || !takes(held, key)) return null;
      e.preventDefault(); // (it may be dropped here)
      return key;
    };
    const listeners = {
      dragover: (e) => setOver(place(e)),
      drop(e) {
        const key = place(e);
        setHeld(null);
        if (key !== null) drop.current(held, key);
      },
      dragend: () => setHeld(null),
      pointerdown: () => setHeld(null), // (there is no dragend when the row that was held is gone)
    };
    const all = Object.entries(listeners);
    all.forEach(([type, fn]) => document.addEventListener(type, fn));
    return () => {
      all.forEach(([type, fn]) => document.removeEventListener(type, fn));
      setOver(null);
    };
  }, [held, drop]);
  return { held, over, start: setHeld };
}
