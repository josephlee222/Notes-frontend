import { Editor } from '@tiptap/core';
import { TextSelection } from '@tiptap/pm/state';
import { editorExtensions } from './extensions';
import { MarkdownBridge } from './markdown/bridge';

/**
 * For tests: the note editor without a page. Letters and keys go through the same plugins as in a browser, and the
 * Markdown is read and written as the note page does it. A | in the note is where the caret goes, two of them a selection.
 */
export function openNote(note, extra = []) {
  const marks = [];
  const editor = new Editor({ element: null, content: { type: 'doc', content: [{ type: 'paragraph' }] }, extensions: [...editorExtensions(), ...extra] });
  const view = {
    get state() {
      return editor.editorState;
    },
    updateState: (state) => (editor.editorState = state),
    dispatch: (tr) => editor.dispatchTransaction(tr),
    dom: {},
    composing: false,
    editable: true,
    isDestroyed: false,
    hasFocus: () => true,
    focus: () => {},
  };
  editor.editorView = view;
  view.updateState(editor.state.reconfigure({ plugins: editor.extensionManager.plugins }));
  const bridge = new MarkdownBridge({ schema: editor.schema });
  const doc = bridge.load(note);
  editor.view.dispatch(editor.state.tr.replaceWith(0, editor.state.doc.content.size, doc.content).setMeta('addToHistory', false));
  editor.state.doc.descendants((n, pos) => {
    if (n.isText) [...n.text].forEach((c, i) => c === '|' && marks.push(pos + i));
  });
  if (marks.length) {
    const tr = editor.state.tr.setMeta('addToHistory', false);
    [...marks].reverse().forEach((at) => tr.delete(at, at + 1));
    const [from, to = from + 1] = marks;
    view.dispatch(tr.setSelection(TextSelection.create(tr.doc, from, to - 1)));
  }
  bridge.load(note.replaceAll('|', ''));
  bridge.adopt(editor.state.doc);

  const some = (prop, run) => editor.state.plugins.some((p) => p.props[prop] && run(p.props[prop].bind(p)));
  const api = {
    editor,
    bridge,
    view,
    get doc() {
      return editor.state.doc;
    },
    /** The Markdown that would be saved now. */
    get md() {
      return bridge.toMarkdown(editor.state.doc);
    },
    /** The text on each line, with a | where the caret is. */
    get caret() {
      const { $head } = editor.state.selection;
      return `${$head.parent.textBetween(0, $head.parentOffset, '\n', '*')}|${$head.parent.textBetween($head.parentOffset, $head.parent.content.size, '\n', '*')}`;
    },
    type(text) {
      for (const c of text) {
        const { from, to } = editor.state.selection;
        if (!some('handleTextInput', (f) => f(view, from, to, c, () => editor.state.tr.insertText(c, from, to)))) view.dispatch(editor.state.tr.insertText(c, from, to));
      }
      return api;
    },
    /** Presses a key, like 'Enter' or 'Shift-Tab'. Returns whether the editor did something with it (or kept it from the browser). */
    key(name) {
      const keys = name.split('-');
      const key = keys.pop();
      const event = { key, target: view.dom, shiftKey: keys.includes('Shift'), ctrlKey: keys.includes('Mod'), altKey: keys.includes('Alt'), metaKey: false, preventDefault() {} };
      if (some('handleKeyDown', (f) => f(view, event))) return true;
      const { empty, from, $from } = editor.state.selection;
      if (key === 'Backspace' && empty && $from.parentOffset) view.dispatch(editor.state.tr.delete(from - 1, from));
      return false;
    },
    press(...names) {
      names.forEach((n) => api.key(n));
      return api;
    },
  };
  return api;
}
