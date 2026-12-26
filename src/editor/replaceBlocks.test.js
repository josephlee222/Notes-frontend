import { describe, expect, it } from 'vitest';
import { EditorState } from '@tiptap/pm/state';
import { MarkdownBridge } from './markdown/bridge';
import { replaceBlocks } from './replaceBlocks';

const change = (was, next) => {
  const bridge = new MarkdownBridge();
  const state = EditorState.create({ doc: bridge.load(was) });
  const res = replaceBlocks(state, bridge.splice(state.doc, next));
  expect(res.tr.doc.eq(new MarkdownBridge({ schema: bridge.schema }).load(next))).toBe(true);
  return { ...res, was: state.doc, now: res.tr.doc };
};

describe('replaceBlocks', () => {
  it('changes only the list item someone else types in', () => {
    const { from, to, by, was, now } = change('- one\n- two \n- three\n\nEnd', '- one\n- two \n- threes\n\nEnd');
    expect([to - from, by]).toEqual([0, 1]);
    expect(was.resolve(from).parent.textContent).toBe('three');
    expect(now.textBetween(from, to + by)).toBe('s');
  });
  it('changes only a cell of a table, and one letter of two alike', () => {
    expect(change('| a | b |\n| - | - |\n| 1 | 2 |', '| a | b |\n| - | - |\n| 1 | 23 |').by).toBe(1);
    expect(change('- boook', '- book').by).toBe(-1);
    expect(change('- 😀😀', '- 😀😀😀').by).toBe(2);
  });
  it('puts in, takes out and turns around whole blocks', () => {
    change('One\n\nTwo\n\nThree', 'One\n\nThree');
    change('- one\n- three', '- one\n- two\n  - deep\n- three');
    change('- one\n- two', '1. one\n2. two');
    change('Text', '> Text\n\n```\ncode\n```');
    change('```kanban\nTo do\n- a\nDone\n```', '```kanban\nTo do\nDone\n- a\n```');
  });
});
