import { EditorState } from '@tiptap/pm/state';
import { expect, test } from 'vitest';
import { rebase } from '../merge';
import { cutCard } from './cutCard';
import { MarkdownBridge } from './markdown/bridge';

const PIC = '![Beach](https://a.test/1.png)';
const FILE = '[📎 Plans.zip](https://a.test/2.zip "attachment 1 KB")';

/** The note's Markdown after its first file or picture was taken out. */
function without(md) {
  const bridge = new MarkdownBridge();
  const state = EditorState.create({ doc: bridge.load(md) });
  let at = null;
  state.doc.descendants((node, pos) => {
    if (at == null && ['image', 'attachment'].includes(node.type.name)) at = pos;
  });
  return bridge.toMarkdown(state.apply(cutCard(state, at)).doc);
}

test('a file on its own line goes with the line, and the rest stays as it was typed', () => {
  expect(without(`* One\n\n${FILE}\n\nTwo __bold__`)).toBe('* One\n\nTwo __bold__');
  expect(without(`${PIC}\n\nTwo`)).toBe('Two');
  expect(without(`One\n\n${PIC}`).trim()).toBe('One');
});

test('one between words, in a list or in a table leaves what is around it', () => {
  expect(without(`See ${PIC} here`)).toMatch(/^See +here$/);
  expect(without(`- One\n- ${FILE}\n- Two`)).toMatch(/^- One\n-\s*\n- Two$/);
  expect(without(`| A | B |\n| --- | --- |\n| ${PIC} | 2 |`)).toMatch(/\|\s*\| 2 \|/);
  expect(without(PIC).trim()).toBe('');
});

test('undoing it by its text brings it back, also after more was written', () => {
  const before = `One\n\n${FILE}\n\nTwo`;
  const after = without(before);
  expect(rebase(after, before, after)).toBe(before);
  expect(rebase(after, before, after.replace('One', 'One and more').replace('Two', 'Two too'))).toBe(`One and more\n\n${FILE}\n\nTwo too`);
});
