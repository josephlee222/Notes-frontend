// One page is drawn at a time, the one in view first and then those around it: five at once would all
// be ready only when the last one is. `inView()` is the number of the page in view; the queue is
// called with a page's number and what draws it (a promise), and gives back how to step out again.
export default function drawQueue(inView) {
  const waiting = new Set();
  let busy = false;
  const next = () => {
    if (busy || !waiting.size) return;
    const now = inView() + 0.25; // of the two next to it, the one after it first
    const [turn] = [...waiting].sort((a, b) => Math.abs(a.n - now) - Math.abs(b.n - now));
    waiting.delete(turn);
    busy = true;
    turn.draw().finally(() => {
      busy = false;
      next();
    });
  };
  return (n, draw) => {
    const turn = { n, draw };
    waiting.add(turn);
    queueMicrotask(next); // when all the pages that came near together have asked
    return () => waiting.delete(turn);
  };
}
