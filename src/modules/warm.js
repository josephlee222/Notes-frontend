// Keeps the modules a person has on ready for offline use. The service worker's precache holds core
// only; each module's files (its chunks, styles and fonts, listed per build in module-chunks.json by
// vite.config.js) are fetched here once the app is idle, and the service worker's runtime caching keeps
// them. Files already cached are skipped, and a module that is off is never fetched.

let listPromise = null;

/** module-chunks.json for the running build: { id: [files] } ({} when it can't be read). */
function moduleFiles() {
  listPromise ||= fetch('/module-chunks.json', { cache: 'no-cache' })
    .then((r) => (r.ok ? r.json() : {}))
    .catch(() => {
      listPromise = null; // try again next time
      return {};
    });
  return listPromise;
}

/** Whether a fetch now would be stored by the service worker for offline use. */
const canWarm = () => typeof caches !== 'undefined' && !!navigator.serviceWorker?.controller && navigator.onLine;

/**
 * Fetches the files of the modules that `isOn(id)` accepts and that aren't cached yet, one at a time
 * between idle moments. Returns a function that stops it. Waits for the service worker to take control
 * on a first visit.
 */
export function warmModules(isOn, idle = window.requestIdleCallback || ((f) => setTimeout(f, 1500))) {
  let stopped = false;
  const sw = navigator.serviceWorker;
  const run = async () => {
    if (stopped || !canWarm()) return;
    const list = await moduleFiles();
    const files = [...new Set(Object.keys(list).filter(isOn).flatMap((id) => list[id]))].map((f) => `/${f}`);
    for (const url of files) {
      if (stopped || !canWarm()) return;
      if (await caches.match(url)) continue;
      await new Promise((done) => idle(done));
      await fetch(url).catch(() => {});
    }
  };
  if (sw && !sw.controller) sw.addEventListener('controllerchange', run, { once: true });
  else run();
  return () => {
    stopped = true;
    sw?.removeEventListener('controllerchange', run);
  };
}
