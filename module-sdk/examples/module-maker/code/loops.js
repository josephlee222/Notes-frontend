// A loop that never ends would stop the whole page. So what the preview runs says __loop('main.js:12') at each turn of a loop (transform.js puts it there), and
// this is what answers: after a while without a pause it ends the loop with an error. It goes into the frame of the preview, so it needs nothing else.
//
//   globalThis.__loop = makeLoopGuard();
export function makeLoopGuard({ most = 2000, now = () => performance.now(), pause = (fn) => setTimeout(fn) } = {}) {
  let since = 0; // when this stretch of work began; 0: nobody is waiting
  let turns = 0;
  return (where) => {
    // (Looking at the clock costs more than most loops do.)
    if (++turns & 255) return;
    if (!since) {
      since = now();
      // (Runs as soon as the page has a moment: then it isn't one stretch any more.)
      pause(() => (since = 0));
      return;
    }
    if (now() - since < most) return;
    since = 0;
    throw Object.assign(new Error(`This loop doesn't end (${where})`), { code: 'endless', where });
  };
}
