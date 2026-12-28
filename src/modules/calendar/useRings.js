import { useEffect, useState } from 'react';
import { loadPart } from '../../lazyPart';
import { useTransitionHold } from '../../motion';

let loaded = null;

/**
 * [rings.js, waiting]: rings.js once a note repeats (`needed`) and it is here, before that null. While `waiting` is true the
 * page shows no notes yet, so that nothing moves when the reminders come in between: a moment, as the file is on the device.
 * Without it (offline, and never needed before) the calendar has the next time of each reminder.
 */
export function useRings(needed) {
  const [rings, setRings] = useState(loaded);
  const [late, setLate] = useState(false);
  useEffect(() => {
    if (!needed || rings) return undefined;
    const timer = setTimeout(() => setLate(true), 300);
    loadPart(() => import('./rings')).then((m) => setRings((loaded = m)), () => setLate(true));
    return () => clearTimeout(timer);
  }, [needed, rings]);
  const waiting = needed && !rings && !late;
  useTransitionHold(waiting);
  return [rings, waiting];
}
