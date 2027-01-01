import { Extension } from '@tiptap/core';
import { TextSelection } from '@tiptap/pm/state';

// Note links, due dates and formulas in a line. The arrow keys take the caret past one, to its other side: selected,
// as the editor library would have it, the next letter typed would replace it. A tap still selects it. Alt+Enter opens the
// note link at the caret, as a tap on it does.
const CHIPS = new Set(['wikiLink', 'dueDate', 'mathInline', 'rawInline']);

/** The caret on the other side of the chip before (dir -1) or after it, or null when there is none. */
export function passChip(state, dir) {
  const { $cursor } = state.selection;
  const chip = dir < 0 ? $cursor?.nodeBefore : $cursor?.nodeAfter;
  if (!CHIPS.has(chip?.type.name)) return null;
  return state.tr.setSelection(TextSelection.create(state.doc, $cursor.pos + dir * chip.nodeSize)).scrollIntoView();
}

export const Chips = Extension.create({
  name: 'chips',
  addKeyboardShortcuts() {
    const pass = (dir) => () => {
      const tr = passChip(this.editor.state, dir);
      if (tr) this.editor.view.dispatch(tr);
      return !!tr;
    };
    const [left, right] = [pass(-1), pass(1)];
    const open = () => {
      const { view, state } = this.editor;
      const { $cursor, from, node } = state.selection;
      const at = [$cursor?.nodeAfter || node, $cursor?.nodeBefore].findIndex((n) => n?.type.name === 'wikiLink');
      if (at < 0) return false;
      view.nodeDOM(from - at).querySelector('.md-wiki').click();
      return true;
    };
    // (With Ctrl or Alt they go a word further: past the chip.)
    return { ArrowLeft: left, 'Ctrl-ArrowLeft': left, 'Alt-ArrowLeft': left, ArrowRight: right, 'Ctrl-ArrowRight': right, 'Alt-ArrowRight': right, 'Alt-Enter': open };
  },
});
