import { EditorState, TextSelection } from '@tiptap/pm/state';
import { expect, test } from 'vitest';
import { MarkdownBridge } from './markdown/bridge';
import { outsideChange } from './outsideChange';

// `|` is the caret, as in the editor: before a change from outside, and after it.
test.each([
  ['stays with its word when someone types before it', 'one two|', 'zero one two', 'zero one two|'],
  ['stays before what someone types right there', 'one| two', 'one new two', 'one| new two'],
  ['stays after a word that someone else makes bold', 'one two|', 'one **two**', 'one two|'],
  ['goes along when its line is cut in two above it', 'one two three| four', 'one\n\ntwo three four', 'two three| four'],
  ['goes along when that leaves a space at the start', 'one two three| four', 'one\n\n&#x20;two three four', ' two three| four'],
  ['goes along and stays before what someone types right there', 'one two|', 'one\n\ntwo new', 'two| new'],
  ['goes along with its item', '- one two three|\n- four', '- one\n- two three\n- four', 'two three|'],
  ['goes along when its line is joined to the one above', 'one\n\ntwo three| four', 'one two three four', 'one two three| four'],
  ['stays in its item when a list starts right above', '1. aa\n2. b|\n3. cc', '1. aa\n2. new\n3. b\n4. cc', 'b|'],
])('the caret %s', (_name, before, md, want) => {
  const bridge = new MarkdownBridge();
  const was = before.replace('|', '');
  const doc = bridge.load(was);
  let state = EditorState.create({ doc, selection: TextSelection.create(doc, bridge.offsetToPos(doc, before.indexOf('|'))) });
  state = state.apply(outsideChange(state, bridge, was, md, true));
  bridge.adopt(state.doc);
  const { parent, parentOffset } = state.selection.$head;
  const text = parent.textContent;
  expect(`${text.slice(0, parentOffset)}|${text.slice(parentOffset)}`).toBe(want);
  expect(bridge.toMarkdown(state.doc)).toBe(md);
  expect(outsideChange(state, bridge, md, md, true)).toBe(null);
});
