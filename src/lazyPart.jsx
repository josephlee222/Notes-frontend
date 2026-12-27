// A part of the app whose code is fetched the first time it shows: like React.lazy, but one that can be tried
// again. React.lazy keeps a failed download (no connection, or a file that is gone after an update) for good.
// Here the error says that it was a download, and once an ErrorBoundary has shown it, the next time the part
// is drawn it is a new lazy component that fetches the file again.
import { lazy, useState } from 'react';

// The build fetches a part's files ahead of importing them (<link rel="modulepreload">). When that fails, WebKit
// (Safari, every browser on an iPhone) keeps the failure and never asks for the file again, even after a reload,
// until something fetches it past its cache. So those files are fetched like that first.
const failed = new Set();
const fetchFailed = () => Promise.all([...failed].map((url) => fetch(url, { cache: 'reload' }).then((r) => r.ok && failed.delete(url), () => {})));
if (typeof window !== 'undefined') {
  for (const link of document.querySelectorAll('link[data-failed]')) failed.add(link.href); // (index.html asked for it, before this ran)
  window.addEventListener('error', ({ target }) => /preload$/.test(target.rel) && failed.add(target.href), true);
  window.addEventListener('online', fetchFailed);
}

/** `load` (a function that imports a part), also after it failed before. */
export const loadPart = (load) => (failed.size ? fetchFailed().then(load) : load());

/** Part.preload() fetches it ahead: once it is here the part is drawn at once, in the tap that asks for it. */
export function lazyPart(load) {
  let Lazy = null;
  let Ready = null;
  const make = () => {
    const mine = lazy(() =>
      loadPart(load).catch((cause) => {
        // Only forgotten when a boundary has it: React draws a failed part once more first, and must find the failure.
        throw Object.assign(new Error(cause?.message, { cause }), { download: true, forget: () => Lazy === mine && (Lazy = null) });
      }),
    );
    return mine;
  };
  function Part(props) {
    const [Now] = useState(() => Ready || (Lazy ||= make()));
    return <Now {...props} />;
  }
  Part.preload = () => loadPart(load).then((m) => (Ready = m.default));
  return Part;
}
