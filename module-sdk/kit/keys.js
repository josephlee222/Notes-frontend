// Keys. Enter and Escape also pick and drop a word that is being put together with an input method (Japanese, Chinese, Korean), and
// then they aren't meant for the page: so ask isEnter(e), never e.key === 'Enter'.
import { isEnter, isEscape, letterOf } from '../../src/keys.js';

export { isComposing, isEnter, isEscape, letterOf } from '../../src/keys.js';

/** What Enter and Escape do in a field: onKeys(input, { enter: save, escape: close }). Shift+Enter is left to the field. */
export function onKeys(node, { enter, escape }) {
  node.addEventListener('keydown', (e) => {
    if (enter && isEnter(e) && !e.shiftKey) enter(e);
    else if (escape && isEscape(e)) escape(e);
    else return;
    e.preventDefault();
    e.stopPropagation();
  });
  return node;
}

/** Whether a key press is for a field or an open dialog, so that the shortcuts of the page leave it alone. */
export const isTyping = ({ target }) => !!target?.closest?.('input:not([type=checkbox], [type=radio], [type=range], [type=button]), textarea, select, [contenteditable]:not([contenteditable=false]), dialog, [role=dialog], [role=menu]');

/** 'undo' for Ctrl+Z (or Cmd), 'redo' for Ctrl+Shift+Z and Ctrl+Y, on every keyboard, or null. */
export function undoKey(e) {
  if (!(e.ctrlKey || e.metaKey) || e.altKey) return null;
  const letter = letterOf(e);
  if (letter === 'y' || (letter === 'z' && e.shiftKey)) return 'redo';
  return letter === 'z' ? 'undo' : null;
}
