// Keeping up with the server: trying again, not asking too often, and what there is to do when the page goes and comes back.

/**
 * A job that is done one at a time, and again after a while when it failed: const load = retrying(read, { onChange: draw }); load(). Asked for while it runs, it runs
 * once more after that. load.error: why it failed the last time, or null; load.stop() gives up. first: how long it waits at first, in ms, twice as long each time
 * up to `most`. onChange() runs when it is done or failed.
 */
export function retrying(job, { first = 3_000, most = 60_000, onChange } = {}) {
  let running = null;
  let stale = false;
  let timer = 0;
  let tries = 0;
  let over = false;
  const run = () => {
    clearTimeout(timer);
    over = false;
    if (running) {
      stale = true;
      return running;
    }
    stale = false;
    running = (async () => {
      try {
        await job();
        run.error = null;
        tries = 0;
      } catch (e) {
        run.error = e;
      }
      running = null;
      // (A locked note stays locked: whoever opens it asks again, perhaps while it was being read.)
      const final = !run.error || run.error.code === 'locked';
      const pause = final ? 0 : run.error.code === 'rate_limited' ? 60_000 : Math.min(first * 2 ** tries++, most);
      if (!over && (stale || !final)) timer = setTimeout(run, pause);
      onChange?.();
    })();
    return running;
  };
  return Object.assign(run, {
    error: null,
    stop() {
      clearTimeout(timer);
      over = true; // (also for the one that runs now)
      stale = false;
    },
  });
}

/**
 * The same function, run at most once in so many ms: notes.onChange(atMost(load, 3000)). What is asked for in between runs at the end of that. paused(): whether
 * it has to wait; then it runs with the next call.
 */
export function atMost(fn, every = 3_000, { paused = () => false } = {}) {
  let timer = 0;
  let last = -Infinity;
  return () => {
    timer ||= setTimeout(() => {
      timer = 0;
      if (paused()) return;
      last = Date.now();
      fn();
    }, Math.min(every, Math.max(0, last + every - Date.now()))); // (never longer, also when the clock was put back)
  };
}

/**
 * What to do when the page goes and comes back: pageLife({ leave: store.flush, back: load, online: load }). leave(gone) runs when it is hidden, and with true when it is
 * taken away: what is sent then has to go out before the first `await`. back: it is looked at again; online: there is a connection again.
 */
export function pageLife({ leave, back, online }) {
  document.addEventListener('visibilitychange', () => (document.visibilityState === 'visible' ? back?.() : leave?.(false)));
  addEventListener('pagehide', () => leave?.(true));
  if (online) addEventListener('online', () => online());
}

/** Do something for each of many, a few at a time: await eachAtOnce(ids, read). Every one is tried; when some fail, it fails with the last reason. */
export async function eachAtOnce(items, fn, most = 6) {
  const rest = [...items];
  let failed = null;
  await Promise.all(
    Array.from({ length: Math.min(most, rest.length) }, async () => {
      while (rest.length) await Promise.resolve(rest.shift()).then(fn).catch((e) => (failed = e));
    }),
  );
  if (failed) throw failed;
}
