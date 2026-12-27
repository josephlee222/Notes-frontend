import { TextSelection } from '@tiptap/pm/state';
import { indentItem, itemDepth, outdentItem } from './lists';

// Tab and Shift+Tab, and the Indent and Outdent buttons: a list item a level in or out, code by one step. ProseMirror
// commands, false when there is nothing here to move.

export const indent = (state, dispatch) => (inCode(state) ? indentCode(state, dispatch) : indentItem(state, dispatch));
export const outdent = (state, dispatch) => (inCode(state) ? outdentCode(state, dispatch) : outdentItem(state, dispatch));

const inCode = ({ selection: { $from, $to } }) => $from.parent.type.spec.code && $from.sameParent($to);

// One step in this code: as its first line with a small indent has it, else four spaces.
const stepOf = (code) => /^(\t| {2}| {4})(?=\S)/m.exec(code)?.[1] ?? '    ';

// Where the lines start that the selection touches. (Not the last one when it only ends at its start.)
function lines({ selection: { $from, $to, empty } }) {
  const code = $from.parent.textContent;
  const last = empty ? $to.parentOffset : Math.max($from.parentOffset, $to.parentOffset - 1);
  const first = code.slice(0, $from.parentOffset).lastIndexOf('\n') + 1;
  const starts = [0, ...[...code.matchAll(/\n/g)].map((m) => m.index + 1)];
  return starts.filter((at) => at >= first && at <= last);
}

function indentCode(state, dispatch) {
  const { selection, tr } = state;
  const { $from, empty } = selection;
  const step = stepOf($from.parent.textContent);
  if (empty) tr.insertText(step);
  else for (const at of lines(state).reverse()) tr.insertText(step, $from.start() + at);
  dispatch?.(tr.scrollIntoView());
  return true;
}

function outdentCode(state, dispatch) {
  const { $from } = state.selection;
  const code = $from.parent.textContent;
  const less = new RegExp(`^(?:\\t| {1,${stepOf(code).length === 2 ? 2 : 4}})`);
  const { tr } = state;
  for (const at of lines(state).reverse()) {
    const spaces = less.exec(code.slice(at, at + 4));
    if (spaces) tr.delete($from.start() + at, $from.start() + at + spaces[0].length);
  }
  if (!tr.docChanged) return false;
  dispatch?.(tr.scrollIntoView());
  return true;
}

/** Tab at the start of a paragraph right after a list: it goes into the list's last item. */
export function intoList(state, dispatch) {
  const { $from, empty } = state.selection;
  if (!empty || !$from.parent.isTextblock || $from.parentOffset || itemDepth($from)) return false;
  const start = $from.before();
  const item = state.doc.resolve(start).nodeBefore?.lastChild;
  if (!item || !/Item$/.test(item.type.name) || !item.canReplaceWith(item.childCount, item.childCount, $from.parent.type)) return false;
  if (dispatch) {
    const { tr } = state;
    tr.delete(start, $from.after()).insert(start - 2, $from.parent);
    dispatch(tr.setSelection(TextSelection.create(tr.doc, start - 1)).scrollIntoView());
  }
  return true;
}
