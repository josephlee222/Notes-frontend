import { useEffect, useRef, useState } from 'react';

// Two small hooks for the "something changed, start over" cases that used to set state inside
// effects (an extra render with stale values on screen, and a lint warning).

const UNSET = {};
const sameDeps = (a, b) => a !== UNSET && a.length === b.length && a.every((v, i) => Object.is(v, b[i]));

/**
 * Calls `reset()` during render when any of `deps` changed since the last render (and on the
 * first render), the way React's docs adjust state when a prop changes. `reset` may set state of
 * the calling component; React re-renders straight away without painting the stale values.
 */
export function useResetOn(deps, reset) {
  const [seen, setSeen] = useState(UNSET);
  if (!sameDeps(seen, deps)) {
    setSeen(deps);
    reset();
  }
}

/**
 * Loads data while `enabled`, and again whenever `deps` change. The error clears as soon as the
 * inputs change; data stays until new data arrives so lists don't flash empty.
 * `cause` is the raw failure. `reload()` loads again. `load` returns a promise; `onError` turns a failure into the text to show.
 */
export function useLoad(enabled, load, deps, { onError = (e) => e?.message || String(e), keepData = true } = {}) {
  const [data, setData] = useState(undefined);
  const [error, setError] = useState('');
  const [cause, setCause] = useState(null);
  const [round, setRound] = useState(0);
  const key = [enabled, round, ...deps];
  const [seen, setSeen] = useState(key);
  if (!sameDeps(seen, key)) {
    setSeen(key);
    setError('');
    setCause(null);
    if (!keepData) setData(undefined);
  }
  const fns = useRef({ load, onError });
  useEffect(() => {
    fns.current = { load, onError };
  });
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    Promise.resolve()
      .then(() => fns.current.load())
      .then(
        (d) => alive && setData(d),
        (e) => {
          if (!alive) return;
          setCause(e);
          setError(fns.current.onError(e));
        },
      );
    return () => {
      alive = false;
    };
  }, [enabled, seen]);
  const reload = () => setRound((n) => n + 1);
  return { data, setData, error, setError, cause, reload };
}
