// What runs where one can't see it in the editor just now, for RunsAway.jsx: out of what the trace says (../preview/trace.js).
export const STAYS = 4000; // ms that a word about it stays
const AT_MOST = 12000; // ms: what goes on and on, as every second, is said at first and then no more

/**
 * say({ file, at }) is called with the last that ran in another file than this one, or else in this one when nothing of it can be seen. inSight(places): whether one of them can.
 * Gives a function that ends it.
 */
export function watchAway(trace, { file, inSight, say, now = Date.now }) {
  let since = 0;
  let last = { time: 0 };
  let { lit } = trace.state;
  return trace.onChange(() => {
    if (lit === trace.state.lit) return;
    ({ lit } = trace.state);
    const [other, places] = [...lit].findLast(([name]) => name !== file) || [];
    const mine = [...(lit.get(file) || [])];
    const next = other ? { file: other, at: [...places].at(-1) } : mine.length && !inSight(mine) ? { file, at: mine.at(-1) } : null;
    if (!next) return;
    const time = now();
    if (next.file !== last.file || time - last.time > STAYS) since = time;
    last = { file: next.file, time };
    if (time - since < AT_MOST) say(next);
  });
}
