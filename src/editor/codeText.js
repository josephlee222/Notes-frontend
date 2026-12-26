import { closeHistory } from '@tiptap/pm/history';
import { edits } from '../merge';

/** Where a node of the text is now. An editor that is coming off the page no longer knows that of its views, but still
 *  takes what was typed last. */
export function placeOf(editor, node) {
  let at;
  editor.state.doc.descendants((n, pos) => {
    if (n === node) at = pos;
    return at === undefined;
  });
  return at;
}

/** Give the code block at `pos` the text `next`, as one step to undo, touching only what differs, so a caret in the
 *  block and what someone else types in it at the same moment stay put. */
export function setCode(editor, pos, next, was) {
  const node = typeof pos === 'number' ? editor.state.doc.nodeAt(pos) : null;
  if (node?.textContent === next) return;
  if (editor.isDestroyed || !editor.isEditable || !node || node.textContent !== was) throw Object.assign(new Error('The block changed meanwhile'), { code: editor.isEditable ? 'conflict' : 'read_only' });
  const { tr } = editor.state;
  for (const [from, to, text] of edits(was, next)) tr.insertText(text, pos + 1 + from, pos + 1 + to);
  editor.view.dispatch(closeHistory(tr));
}
