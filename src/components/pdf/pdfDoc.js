import { useEffect, useState } from 'react';

// pdf.js is loaded on first use, so notes without PDFs never download it.
let lib = null;
const pdfjs = () =>
  (lib ||= Promise.all([import('pdfjs-dist'), import('pdfjs-dist/build/pdf.worker.min.mjs?url')]).then(
    ([js, worker]) => {
      js.GlobalWorkerOptions.workerSrc = worker.default;
      return js;
    },
    (e) => {
      lib = null; // offline: the next one tries again
      throw e;
    },
  ));

const KEEP = 10_000; // ms: closing a file and opening it again, or going from one note to the next

// Every address is read once, however many show it (the preview in a note and the viewer over it),
// and let go of when nobody has for a while: an open file holds a worker and all it has downloaded.
const open = new Map(); // address -> { users, doc, task, timer, asks, ask }

export function takePdf(url, load = pdfjs) {
  let file = open.get(url);
  if (!file) {
    file = { users: 0, asks: new Set() }; // asks: who wants to know when a password is needed
    const drop = () => {
      if (open.get(url) === file) open.delete(url);
      file.dropped = true;
      file.task?.destroy();
    };
    file.leave = () => (file.timer = setTimeout(drop, KEEP));
    file.doc = load().then((js) => {
      if (file.dropped) throw new Error('No longer wanted');
      file.task = js.getDocument({ url, isEvalSupported: false });
      // (It waits for the password, and calls this again when that was a wrong one.)
      file.task.onPassword = (give, reason) => {
        file.ask = { give, wrong: reason === 2 };
        file.asks.forEach((tell) => tell(file.ask));
      };
      return file.task.promise;
    });
    file.doc.then(() => (file.ask = null), drop); // (after an error whoever wants it next tries again)
    open.set(url, file);
  }
  clearTimeout(file.timer);
  file.users += 1;
  let held = true;
  return {
    doc: file.doc,
    // tell({ give(password), wrong }) when the file needs one to be read. wrong: another one than was given.
    onPassword(tell) {
      file.asks.add(tell);
      if (file.ask) tell(file.ask);
      return () => file.asks.delete(tell);
    },
    release() {
      if (held && !--file.users && !file.dropped) file.leave();
      held = false;
    },
  };
}

// The document at an address, for as long as the component is on screen: { pdf }, { error } or { ask } (see onPassword),
// none of them while it loads.
export function usePdf(url) {
  const [got, setGot] = useState({});
  useEffect(() => {
    const { doc, onPassword, release } = takePdf(url);
    let alive = true;
    const forget = onPassword((ask) => setGot({ url, ask }));
    doc.then(
      (pdf) => alive && setGot({ url, pdf }),
      (error) => alive && setGot({ url, error }),
    );
    return () => {
      alive = false;
      forget();
      release();
    };
  }, [url]);
  return got.url === url ? got : {};
}

// Height / width of every page, read once so the viewer can lay pages out at any zoom before they
// are drawn. Reading a page's size doesn't render it, so this is quick.
export const pageRatios = (pdf) =>
  Promise.all(
    Array.from({ length: pdf.numPages }, (_, i) =>
      pdf.getPage(i + 1).then((p) => {
        const v = p.getViewport({ scale: 1 });
        return v.height / v.width;
      }),
    ),
  );
