// Taking changes to a block's text back, and bringing them back again (Ctrl+Z, Ctrl+Shift+Z). The editor's own undo knows these
// changes, too, but it doesn't hear of keys that are pressed in here.

/**
 * changes(): what changesTo() gave (changes.js); change(edit, { way }): make a change; took(step): one was taken back or
 * brought back, { code, next }: the text before and after it. Tell it what was saved, and that something was lost.
 */
export function historyOf({ changes, change, took }) {
  const steps = { undo: [], redo: [] }; // what each of them can do, newest last
  let later = null; // what was asked for while a change was still on its way

  function step(way) {
    later = changes().waiting.length ? way : null;
    if (later) return;
    const at = steps[way].findLastIndex(({ next }) => next === changes().text());
    if (at < 0) return; // changed elsewhere since
    const [last] = steps[way].splice(at);
    change((code) => (code === last.next ? last.code : code), { way });
    took?.(last);
  }
  return {
    undo: () => step('undo'),
    redo: () => step('redo'),
    saved({ way }, code, next) {
      steps[way === 'undo' ? 'redo' : 'undo'].push({ code, next });
      if (!way) steps.redo.length = 0;
      if (later && !changes().waiting.length) step(later);
    },
    lost() {
      later = null;
    },
  };
}
