import { Editor } from '@tiptap/core';
import { chainCommands, liftEmptyBlock, newlineInCode, splitBlock } from '@tiptap/pm/commands';
import { splitListItem } from '@tiptap/pm/schema-list';
import { EditorState, TextSelection } from '@tiptap/pm/state';
import { expect, test } from 'vitest';
import { editorExtensions } from './extensions';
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

test('right after a space, the caret goes along with a line that changes while others come in above it', () => {
  const bridge = new MarkdownBridge();
  // (A version was restored, and that is taken back.)
  const [was, md] = ['one\n\ntwo', 'one\n\n![](https://x.org/p.png)\n\n- milk\n- eggs\n\ntwo and all that came before'];
  const doc = bridge.load(was);
  let state = EditorState.create({ doc, selection: TextSelection.atEnd(doc) });
  state = state.apply(state.tr.insertText(' '));
  bridge.toMarkdown(state.doc);
  state = state.apply(outsideChange(state, bridge, was, md, true));
  bridge.adopt(state.doc);
  expect(state.selection.$head.parent.textContent.trimEnd()).toBe('two and all that came before');
  expect(bridge.toMarkdown(state.doc)).toBe(md);
});

// Someone types (`^` is their caret), someone else changes the same block, and they type on: what they had typed must
// not go because Markdown has no way to say it yet (a space at the end of a cell, an empty new line, half an address).
const table = '| Task | Who |\n| --- | --- |\n| milk^ | Ben |\n| eggs | Ana |';
const editor = new Editor({ element: null, content: { type: 'doc', content: [{ type: 'paragraph' }] }, extensions: editorExtensions() });
test.each([
  ['a space in a table cell', table, ' ', 'eggs', 'eggs!', 'two', /\| milk two *\| Ben/],
  ['a new line in a table cell', table, '\v', 'eggs', 'eggs!', 'oat', /\| milk<br>oat *\| Ben/],
  ['a new line in a quote', '> one\n>\n> two^\n\nend', '\n', 'one', 'one!', 'three', /> one!\n>\n> two\n>\n> three\n\nend/],
  ['a new line in a list item', '- one\n- two^\n\nend', '\v', 'one', 'one!', 'three', /- one!\n- two {2}\n {2}three|- one!\n- two\\?\n {2}three/],
  ['a new item over a sub-list', '1. Book^\n   - train\n   - hotel\n2. Pack', '\n', 'hotel', 'hotel!', 'Pay', /^1\. Book\n2\. Pay\n {3}- train\n {3}- hotel!\n3\. Pack$/],
  ['half a web address in a list', '- see^\n- eggs', ' https://example.c', 'eggs', 'eggs!', 'om/cake ok', /^- see <https:\/\/example\.com\/cake> ok\n- eggs!$/],
])('%s stays while someone else types in the same block', (_name, before, typed, a, b, more, want) => {
  const bridge = new MarkdownBridge({ schema: editor.schema });
  const { listItem, taskItem, hardBreak } = editor.schema.nodes;
  let md = before.replace('^', '');
  const [, word] = /(\w+)\^/.exec(before);
  const doc = bridge.load(md);
  let at;
  doc.descendants((n, pos) => void (n.isTextblock && n.textContent === word && (at = pos + 1 + n.content.size)));
  const links = editor.extensionManager.plugins.filter((p) => /autolink/i.test(p.key));
  let state = EditorState.create({ doc, plugins: links, selection: TextSelection.create(doc, at) });
  const type = (keys) => {
    for (const key of keys) {
      const go = (tr) => (state = state.applyTransaction(tr).state);
      if (key === '\n') chainCommands(newlineInCode, splitListItem(listItem), splitListItem(taskItem), liftEmptyBlock, splitBlock)(state, go);
      else if (key === '\v') go(state.tr.replaceSelectionWith(hardBreak.create()));
      else go(state.tr.insertText(key));
      md = bridge.toMarkdown(state.doc);
    }
  };
  type(typed);
  const next = md.replace(a, b);
  expect(next).not.toBe(md);
  state = state.apply(outsideChange(state, bridge, md, next, true));
  bridge.adopt(state.doc);
  type(more);
  expect(md).toMatch(want);
});
