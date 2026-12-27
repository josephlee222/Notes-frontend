import { useEffect, useLayoutEffect, useRef, useState } from 'react';

/**
 * A ref that always holds the latest `value`, for event handlers and long-lived listeners that
 * must see current props without re-subscribing. Updated after render (before paint), so reading
 * it during render is not allowed; read it in handlers and effects.
 */
export function useLatest(value) {
  const ref = useRef(value);
  useLayoutEffect(() => {
    ref.current = value;
  });
  return ref;
}

const LOOK_AGAIN = 15 * 60 * 1000;
/**
 * Calls onDay(now) when it is another day than `day` here: at midnight, or as soon as the page is looked at again.
 * A device that sleeps holds timers up, so it also looks every quarter of an hour. Returns what ends it.
 */
export function watchDay(day, onDay) {
  let id;
  const look = () => {
    clearTimeout(id);
    const now = new Date();
    if (now.toDateString() !== day.toDateString()) onDay(now);
    else id = setTimeout(look, Math.min(new Date(now).setHours(24, 0, 1, 0) - now, LOOK_AGAIN));
  };
  look();
  document.addEventListener('visibilitychange', look);
  return () => {
    clearTimeout(id);
    document.removeEventListener('visibilitychange', look);
  };
}

/** Now, as of the last render that needed it; moves on by itself at local midnight. */
export function useToday() {
  const [today, setToday] = useState(() => new Date());
  useEffect(() => watchDay(today, setToday), [today]);
  return today;
}

/** Listens for `type` on window for the component's lifetime, always calling the latest `handler`. */
export function useWindowListener(type, handler) {
  const ref = useLatest(handler);
  useEffect(() => {
    const on = (e) => ref.current(e);
    window.addEventListener(type, on);
    return () => window.removeEventListener(type, on);
  }, [type, ref]);
}
