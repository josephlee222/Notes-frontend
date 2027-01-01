// Puts a piece of code where it can stand: in the line of the cursor when there is nothing on it, else under it; and what has to be by itself after what the cursor is in.
import { snippet } from '@codemirror/autocomplete';
import { syntaxTree } from '@codemirror/language';
import { addImport } from './imports.js';

/** Where it goes: { from, to, before, after }, where before and after are the line breaks around it. */
function placeFor(state, top) {
  const { head } = state.selection.main;
  let line = state.doc.lineAt(head);
  if (top) {
    let node = syntaxTree(state).resolveInner(head, 0);
    while (node.parent?.parent) node = node.parent;
    if (node.parent) line = state.doc.lineAt(node.to);
  }
  const blank = !line.text.trim();
  const next = line.number < state.doc.lines ? state.doc.line(line.number + 1).text.trim() : '';
  const last = line.number > 1 ? state.doc.line(line.number - 1).text.trim() : '';
  if (blank) return { from: line.from + line.text.length, to: line.to, before: top && last ? '\n' : '', after: top && next ? '\n' : '' };
  return { from: line.to, to: line.to, before: top ? '\n\n' : '\n', after: top && next ? '\n' : '' };
}

/** Put in a piece of piecesFor(), with what it needs, and the cursor in its first gap. */
export function insertPiece(view, { code, uses = [], top = false }, { steps }) {
  steps.together(() => {
    const { from, to, before, after } = placeFor(view.state, top);
    // (snippet() gives each line the indent of the one that it begins on. After a line break that is the line above, which is what is wanted.)
    snippet(`${before}${code}${after}`)(view, { label: '' }, from, to);
    for (const name of uses) {
      const change = addImport(view.state.doc.toString(), name);
      if (change) view.dispatch({ changes: change, userEvent: 'input.complete' });
    }
  });
  view.focus();
}
/** Signs and words as if they were typed, for a row of buttons on a phone. */
export function typeIn(view, text, back = 0) {
  const { from, to } = view.state.selection.main;
  const chosen = view.state.sliceDoc(from, to);
  // (A pair goes around what is chosen.)
  const insert = back && chosen ? text.slice(0, text.length - back) + chosen + text.slice(text.length - back) : text;
  view.dispatch({ changes: { from, to, insert }, selection: { anchor: from + insert.length - back }, userEvent: 'input.type', scrollIntoView: true });
}
