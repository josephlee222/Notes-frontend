// The messages under the preview, oldest first: { id, level, text, more?, at?, time, times }. level: 'log', 'warn', 'error', 'call' (the module asked the app for something) or
// 'note' (the maker says something); 'start' is a line between what was said before the module started again and after. The same one again is counted, and what is too much falls
// off at the front.
export const MOST = 300;

export function makeLog({ most = MOST } = {}) {
  const listeners = new Set();
  let id = 0;
  const it = {
    rows: [],
    /** How many mistakes there were since it started last. */
    errors: 0,
    add(...rows) {
      const all = [...it.rows];
      for (const row of rows) {
        const last = all.at(-1);
        if (last && last.level === row.level && last.text === row.text && last.at?.file === row.at?.file && last.at?.line === row.at?.line) all[all.length - 1] = { ...last, more: row.more ?? last.more, time: row.time ?? Date.now(), times: last.times + 1 };
        else all.push({ time: Date.now(), times: 1, ...row, id: ++id });
      }
      put(all.slice(-most));
    },
    /** It starts again. */
    start: () => it.rows.length && it.rows.at(-1).level !== 'start' && it.add({ level: 'start', text: '' }),
    clear: () => put([]),
    onChange(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
  function put(rows) {
    it.rows = rows;
    it.errors = rows.slice(rows.findLastIndex((r) => r.level === 'start') + 1).filter((r) => r.level === 'error').length;
    listeners.forEach((fn) => fn());
  }
  return it;
}
