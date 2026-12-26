import { describe, test, expect } from 'vitest';
import { Editor } from '@tiptap/core';
import { EditorState, NodeSelection, TextSelection } from '@tiptap/pm/state';
import { editorExtensions } from '../extensions';
import { MarkdownBridge } from '../markdown/bridge';
import { Chips, passChip } from './chips';

const CHIPS = [['a note link', '[[Plan]]'], ['a due date', '📅 2030-01-02'], ['a formula', '$x^2$'], ['raw Markdown', '<kbd>']];

// The note "before CHIP after", without a page, with the caret at `pos`.
function setup(md, pos) {
  const editor = new Editor({ element: null, content: { type: 'doc', content: [{ type: 'paragraph' }] }, extensions: [...editorExtensions(), Chips] });
  const doc = new MarkdownBridge({ schema: editor.schema }).load(md);
  return EditorState.create({ doc, selection: TextSelection.create(doc, pos) });
}

describe('the arrow keys next to a chip', () => {
  test.each(CHIPS)('take the caret past %s, as a caret in the text', (_name, md) => {
    const state = setup(`ab ${md} cd`, 4);
    const right = passChip(state, 1);
    expect(right.selection.toJSON()).toEqual({ type: 'text', anchor: 5, head: 5 });
    expect(right.docChanged).toBe(false);
    expect(passChip(state.apply(right), -1).selection.toJSON()).toEqual({ type: 'text', anchor: 4, head: 4 });
    expect(passChip(state.apply(right), 1)).toBe(null); // text again: the browser's own step
  });
  test('at the very start and end of a line, and between two of them', () => {
    const state = setup('[[A]][[B]]', 1);
    const once = state.apply(passChip(state, 1));
    const twice = once.apply(passChip(once, 1));
    expect([once, twice].map((s) => s.selection.from)).toEqual([2, 3]);
    expect(passChip(twice, 1)).toBe(null);
    expect(passChip(state, -1)).toBe(null);
  });
  test('what is typed then stands beside it, not in its place', () => {
    const state = setup('ab [[Plan]] cd', 4);
    const past = state.apply(passChip(state, 1));
    expect(past.apply(past.tr.insertText('!')).doc.textBetween(0, past.doc.content.size + 1, '', '*')).toBe('ab *! cd');
  });
  test('a selected chip or selected text is left to the editor', () => {
    const state = setup('ab [[Plan]] cd', 4);
    expect(passChip(state.apply(state.tr.setSelection(NodeSelection.create(state.doc, 4))), 1)).toBe(null);
    expect(passChip(state.apply(state.tr.setSelection(TextSelection.create(state.doc, 1, 4))), 1)).toBe(null);
  });
});
