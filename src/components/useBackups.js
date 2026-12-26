import { useCallback, useEffect, useRef, useState } from 'react';
import { Api } from '../api';
import { t } from '../i18n';
import { useLatest } from '../useLatest';
import { useShell } from './shell';

/**
 * Loads the backup status with look(), and again every few seconds while a backup waits or runs (also when the server
 * doesn't answer for a while). `show` gets each status, `fail` a failed load, `done` the backup that just ended.
 */
export function watchBackups({ load, show, fail, done, every = 3000 }) {
  let pending = null; // the id of the backup that waits or runs
  let timer = null;
  let stopped = false;
  const look = async () => {
    clearTimeout(timer);
    try {
      const b = await load();
      if (stopped) return;
      const ended = b.pending?.id === pending ? null : b.history.find((run) => run.id === pending);
      pending = b.pending?.id ?? null;
      show(b);
      if (ended) done(ended);
    } catch (e) {
      if (stopped) return;
      fail(e);
    }
    clearTimeout(timer);
    if (pending) timer = setTimeout(look, every);
  };
  const stop = () => {
    stopped = true;
    clearTimeout(timer);
  };
  return { look, stop };
}

/**
 * The server's backups for the Admin page: `backups` (null until loaded), `error`, `busy` while one starts, waits or
 * runs, and `run()` to start one. A toast says how it ended.
 */
export function useBackups(enabled) {
  const { toast } = useShell();
  const [backups, setBackups] = useState(null);
  const [error, setError] = useState('');
  const [starting, setStarting] = useState(false);
  const watcher = useRef(null);
  const say = useLatest(toast);
  useEffect(() => {
    if (!enabled) return undefined;
    watcher.current = watchBackups({
      load: Api.backups,
      show: (b) => {
        setBackups(b);
        setError('');
      },
      fail: (e) => setError(e.message),
      done: (run) => say.current(t(run.status === 'success' ? 'Backup finished' : "The backup didn't work")),
    });
    watcher.current.look();
    return watcher.current.stop;
  }, [enabled, say]);
  const run = useCallback(async () => {
    setStarting(true);
    try {
      await Api.runBackup();
    } catch (e) {
      // 409: one started meanwhile (the nightly one, or another admin's), and its progress shows now.
      if (e.status !== 409) say.current(e.message);
    }
    await watcher.current?.look();
    setStarting(false);
  }, [say]);
  return { backups, error, busy: starting || !!backups?.pending, run };
}
