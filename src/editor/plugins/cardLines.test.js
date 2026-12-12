import { describe, test, expect } from 'vitest';
import { EditorState, TextSelection } from '@tiptap/pm/state';
import { MarkdownBridge } from '../markdown/bridge';
import { lineAfter, isCardLine } from './cardLines';

const FILE = '[📎 doc.txt](/uploads/a.txt "attachment 5 B")';

// The line the caret gets after an uploaded file card.
describe('a line after a card', () => {
  const setup = (md) => {
    const b = new MarkdownBridge();
    const doc = b.load(md);
    return { b, state: EditorState.create({ doc, selection: TextSelection.atEnd(doc) }) };
  };
  test('a note that is only a file card gets an empty line with the caret, and no Markdown changes', () => {
    const { b, state } = setup(FILE);
    expect(isCardLine(state.doc.firstChild)).toBe(true);
    const tr = state.tr;
    expect(lineAfter(tr, tr.selection.head)).toBe(true);
    expect(tr.doc.childCount).toBe(2);
    expect(tr.selection.$head.parent).toBe(tr.doc.lastChild);
    expect(b.toMarkdown(tr.doc)).toBe(FILE);
    tr.insertText('after the file');
    expect(b.toMarkdown(tr.doc)).toBe(`${FILE}\n\nafter the file`);
  });
  test('an empty line that already follows is reused', () => {
    const { state } = setup(FILE);
    const tr = state.tr;
    lineAfter(tr, 1);
    const size = tr.doc.childCount;
    lineAfter(tr, 1);
    expect(tr.doc.childCount).toBe(size);
  });
  test('a card in the middle gets a line before the next paragraph', () => {
    const { b, state } = setup(`Before\n\n${FILE}\n\nAfter`);
    const tr = state.tr;
    const pos = state.doc.child(0).nodeSize + 1;
    expect(lineAfter(tr, pos)).toBe(true);
    tr.insertText('typed');
    expect(b.toMarkdown(tr.doc)).toBe(`Before\n\n${FILE}\n\ntyped\n\nAfter`);
  });
  test('text blocks are left alone', () => {
    const { state } = setup('Just text');
    const tr = state.tr;
    expect(lineAfter(tr, 2)).toBe(false);
    expect(tr.docChanged).toBe(false);
  });
});
