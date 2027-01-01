// Taking changes to a block's text back, and bringing them back again (Ctrl+Z, Ctrl+Shift+Z). The editor's own undo knows these
// changes, too, but it doesn't hear of keys that are pressed in here.

/** The text `code` with what is different between `from` and `to` taken over, or null when someone else changed those lines. */
export function backIn(code, from, to) {
  if (code === from) return to;
  if (code === to) return code; // (the editor's own undo was quicker: a line that is back must not come twice)
  const [now, a, b] = [code, from, to].map((text) => text.split('\n'));
  let top = 0;
  while (top < Math.min(a.length, b.length) && a[top] === b[top]) top++;
  let end = 0;
  while (end < Math.min(a.length, b.length) - top && a[a.length - 1 - end] === b[b.length - 1 - end]) end++;
  const old = a.slice(top, a.length - end);
  const fits = (k) => old.every((line, i) => now[k + i] === line) && (old.length || (k ? now[k - 1] === a[top - 1] : !top) || now[k] === a[top]);
  const places = Array.from({ length: now.length - old.length + 1 }, (_, k) => k).filter(fits);
  if (!places.length) return null;
  const at = places.sort((x, y) => Math.abs(x - top) - Math.abs(y - top))[0];
  now.splice(at, old.length, ...b.slice(top, b.length - end));
  return now.join('\n');
}
/**
 * changes(): what changesTo() gave (changes.js); change(edit, { way }): make a change; took(step): one was taken back or
 * brought back, { code, next }: the text before and after it. Tell it what was saved, and that something was lost.
 */
export function historyOf({ changes, change, took }) {
  const steps = { undo: [], redo: [] }; // what each of them can do, newest last
  let asked = []; // what was asked for and not done yet: each waits for the changes from before it. A new list once something was lost

  function step(way) {
    const last = steps[way].pop();
    if (!last) return;
    // (Someone else may have changed other lines since: those stay.)
    change((code) => backIn(code, last.next, last.code), { way });
    took?.(last);
  }
  function next() {
    const all = asked;
    changes().after(() => {
      if (asked !== all) return;
      step(all[0]);
      all.shift();
      if (asked === all && all.length) next();
    });
  }
  const ask = (way) => asked.push(way) === 1 && next();
  return {
    undo: () => ask('undo'),
    redo: () => ask('redo'),
    /** Whether there is something to undo, or to redo: can('redo'). */
    can: (way) => steps[way].length > 0,
    saved({ way }, code, next) {
      steps[way === 'undo' ? 'redo' : 'undo'].push({ code, next });
      if (!way) steps.redo.length = 0;
    },
    lost() {
      asked = [];
    },
  };
}
