import { TextSelection } from '@tiptap/pm/state';

/** The change that takes the file, picture or voice note at `pos` out of the text, and its line too when nothing else is in
 *  it. The caret is left there. */
export function cutCard(state, pos) {
  const $pos = state.doc.resolve(pos);
  const above = $pos.depth > 0 && $pos.node(-1);
  const line = above && $pos.index(-1);
  // (Not the only line of a list item, a table cell or the note: they need one.)
  const whole = above && $pos.parent.type.name === 'paragraph' && $pos.parent.childCount === 1 && above.canReplace(line, line + 1);
  const [from, to] = whole ? [$pos.before(), $pos.after()] : [pos, pos + state.doc.nodeAt(pos).nodeSize];
  const tr = state.tr.delete(from, to);
  return tr.setSelection(TextSelection.near(tr.doc.resolve(from)));
}
