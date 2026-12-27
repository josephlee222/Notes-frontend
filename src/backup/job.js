// The export or import that is under way. It belongs to the app and not to the page or dialog it was started from, so
// those can be closed meanwhile. One at a time.
import { useEffect, useSyncExternalStore } from 'react';
import { holdUpdate } from '../appUpdate';
import { onSignOut } from '../session';

let job = null; // { kind, progress, result, error }, the last two when it is done
let running = null; // { ctrl, promise }
let watching = 0; // dialogs that show it
const listeners = new Set();

function set(next) {
  job = next;
  listeners.forEach((l) => l());
}
const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** The job of this kind ('export', 'import'), or of any: { kind, progress, result, error }, or null. */
export function useJob(kind) {
  const now = useSyncExternalStore(subscribe, () => job);
  return !kind || now?.kind === kind ? now : null;
}
export const isRunning = (j) => !!j && !j.result && !j.error;

/** Starts work({ signal, onProgress }), which resolves to the result. said(job): told at the end, when no dialog shows it
 *  any more. */
export function startJob(kind, work, said) {
  if (running) return;
  const ctrl = new AbortController();
  set({ kind, progress: null });
  let drawn = 0;
  const onProgress = (progress) => {
    if (running?.ctrl !== ctrl || (performance.now() - drawn < 100 && progress.done < progress.total)) return;
    drawn = performance.now();
    set({ kind, progress });
  };
  const end = (result, error) => {
    running = null;
    if (ctrl.signal.aborted && !result) set(null);
    else {
      set({ kind, result, error });
      if (!watching) said?.(job);
    }
  };
  running = { ctrl, promise: null };
  running.promise = Promise.resolve()
    .then(() => work({ signal: ctrl.signal, onProgress }))
    .then((result) => end(result, null), (error) => end(null, error));
}
export const cancelJob = () => running?.ctrl.abort();
/** Forgets a job that is done, once the person has seen what became of it. */
export const dropJob = () => !running && job && set(null);
/** For a dialog that shows the job while it is open. */
export function useWatchJob(open) {
  useEffect(() => {
    if (!open) return undefined;
    watching++;
    return () => void watching--;
  }, [open]);
}

holdUpdate(() => !!running);
if (typeof window !== 'undefined') {
  window.addEventListener('beforeunload', (e) => {
    if (!running) return;
    e.preventDefault();
    e.returnValue = ''; // older engines need it set
  });
}
// Nothing it still does may land in the next account.
onSignOut('backup', async () => {
  const last = running;
  last?.ctrl.abort();
  await last?.promise;
  set(null);
});
