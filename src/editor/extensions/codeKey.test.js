import { test, expect } from 'vitest';
import { Editor } from '@tiptap/core';
import { EditorState, TextSelection } from '@tiptap/pm/state';
import { editorExtensions } from './index';

// Presses a key with Ctrl and "word" selected, as the editor's plugins see it. Gives the text's marks.
function press(key) {
  const content = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'word' }] }] };
  const editor = new Editor({ element: null, content, extensions: editorExtensions() });
  editor.view.updateState(EditorState.create({ doc: editor.state.doc, plugins: editor.extensionManager.plugins, selection: TextSelection.create(editor.state.doc, 1, 5) }));
  const event = { key, ctrlKey: true, altKey: false, metaKey: false, shiftKey: false, preventDefault() {} };
  editor.extensionManager.plugins.some((p) => p.props.handleKeyDown?.call(p, editor.view, event));
  return editor.state.doc.firstChild.firstChild.marks.map((m) => m.type.name);
}

test('Ctrl+E only switches to the Markdown: selected text stays as it is', () => {
  expect(press('e')).toEqual([]);
});
test('Ctrl+` makes it code', () => {
  expect(press('`')).toEqual(['code']);
});
test('Ctrl+B still makes it bold', () => {
  expect(press('b')).toEqual(['bold']);
});
