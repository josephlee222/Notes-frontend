import { EditorState } from '@tiptap/pm/state';
import { expect, test, vi } from 'vitest';
import { placeOf, setCode } from './codeText';
import { MarkdownBridge } from './markdown/bridge';

function open(md, more) {
  const bridge = new MarkdownBridge();
  const e = { state: EditorState.create({ doc: bridge.load(md) }), isEditable: true, isDestroyed: false, md: () => bridge.toMarkdown(e.state.doc), ...more };
  e.view = { dispatch: vi.fn((tr) => (e.state = e.state.apply(tr))) };
  return e;
}
const board = (text) => `Top\n\n\`\`\`kanban\n${text}\n\`\`\`\n\nEnd`;
const blockOf = (e) => e.state.doc.child(1);

test('a block takes a card that was being typed when its editor came off the page', () => {
  const e = open(board('To do\n- one\nDone'));
  setCode(e, placeOf(e, blockOf(e)), 'To do\n- one\n- mine\nDone', 'To do\n- one\nDone');
  expect(e.md()).toBe(board('To do\n- one\n- mine\nDone'));
  // Once: the block may have sent the same itself, just before.
  setCode(e, placeOf(e, blockOf(e)), 'To do\n- one\n- mine\nDone', 'To do\n- one\nDone');
  expect(e.view.dispatch).toHaveBeenCalledTimes(1);
});

test('it says so when a block can’t take it, so the words can be given back', () => {
  const from = (e, shown = blockOf(e)) => {
    try {
      setCode(e, placeOf(e, shown), 'A\n- mine', 'A');
    } catch (err) {
      return err.code;
    }
    return e.md();
  };
  expect(from(open(board('A')))).toBe(board('A\n- mine'));
  expect(from(open(board('B')))).toBe('conflict'); // someone else changed it
  expect(from(open('Top\n\nEnd'), blockOf(open(board('A'))))).toBe('conflict'); // deleted
  expect(from(open(board('A'), { isEditable: false }))).toBe('read_only');
  expect(from(open(board('A'), { isDestroyed: true }))).toBe('conflict');
});
