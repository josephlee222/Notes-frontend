// Pages that are not needed to show the notes list or a note are loaded separately, so the app starts
// with less code. Once a page's code has arrived it renders straight away (no Suspense frame), which
// matters for view transitions: the new page must be on screen when the transition takes its
// picture. App calls preload() for every page while the app is idle after sign-in, and the service
// worker keeps the files for offline use. If a page is opened before its code has arrived, the
// transition waits for it (up to MAX_CODE_WAIT in CodeWaiting.jsx) instead of showing a blank page.
import { Suspense, useState } from 'react';
import Waiting from './components/CodeWaiting';
import { lazyPart } from './lazyPart';

export function lazyPage(load) {
  let Loaded = null;
  let promise = null;
  const preload = () =>
    (promise ||= load().then(
      (m) => (Loaded = m.default),
      (e) => {
        promise = null; // try again next time (offline before the file was cached)
        throw e;
      },
    ));
  const Lazy = lazyPart(() => preload().then(() => ({ default: Loaded })));
  function Page(props) {
    // Decided once, when the page opens. Going over to Loaded later, on whatever draws the app again next, would
    // start the page over: its dialogs close, what was typed is gone and it scrolls to the top.
    const [Ready] = useState(() => Loaded);
    if (Ready) return <Ready {...props} />;
    return (
      <Suspense fallback={<Waiting />}>
        <Lazy {...props} />
      </Suspense>
    );
  }
  Page.preload = preload;
  return Page;
}
