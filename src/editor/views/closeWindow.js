import { flushSync } from 'react-dom';

/**
 * Closes a window over the text (SourceDialog.jsx) with what `close` does. The window gives the focus back to the text,
 * and Firefox then has the caret at the start of the note, whatever the editor says: so the page is told once more.
 */
export function closeWindow({ view }, close) {
  flushSync(close);
  if (view.hasFocus()) view.focus();
}
