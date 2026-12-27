import { describe, expect, test } from 'vitest';
import { TextSelection } from '@tiptap/pm/state';
import { openNote } from '../editor.fake';

const code = (lines) => `\`\`\`js\n${lines}\n\`\`\``;
const inCode = (lines, ...keys) => openNote(code(lines)).press(...keys);

describe('Tab in code', () => {
  test('puts an indent at the caret', () => {
    expect(inCode('ab|cd', 'Tab').md).toBe(code('ab    cd'));
    expect(inCode('a {\n  b\n|\n}', 'Tab').caret).toBe('a {\n  b\n  |\n}');
    expect(inCode('a {\n\tb\n|\n}', 'Tab').caret).toBe('a {\n\tb\n\t|\n}');
  });
  test('indents all selected lines, and takes it off again', () => {
    const note = inCode('a\nb|b\n\nc|c\nd', 'Tab');
    expect(note.md).toBe(code('a\n    bb\n    \n    cc\nd'));
    expect(note.press('Shift-Tab').md).toBe(code('a\nbb\n\ncc\nd'));
    expect(note.press('Shift-Tab').md).toBe(code('a\nbb\n\ncc\nd'));
  });
  test('not the line after a selection that ends with a line break', () => {
    expect(inCode('|a\n|b', 'Tab').md).toBe(code('    a\nb'));
  });
  test('Shift+Tab takes off what there is, with the caret anywhere in the line', () => {
    expect(inCode('  a|b', 'Shift-Tab').md).toBe(code('ab'));
    expect(inCode('\n      ab|', 'Shift-Tab').md).toBe(code('\n  ab'));
    expect(inCode('\ta|b', 'Shift-Tab').md).toBe(code('ab'));
    expect(inCode('a|b', 'Shift-Tab').md).toBe(code('ab'));
  });
  test('is one step to undo', () => {
    expect(inCode('|a\nb\nc|', 'Tab', 'Mod-z').md).toBe(code('a\nb\nc'));
  });
});

describe('Tab stays in the text', () => {
  test.each(['text|', '# title|', '> quote|', '- one|', '- a\n- b|', '- [ ] a|', code('a|')])('in %j', (md) => {
    for (const key of ['Tab', 'Shift-Tab']) expect(openNote(md).key(key)).toBe(true);
  });
  test('and changes nothing in a paragraph', () => {
    expect(openNote('te|xt').press('Tab', 'Shift-Tab').md).toBe('text');
  });
  test('goes on in the last item after a list', () => {
    const note = openNote('- a\n- [ ] b\n\n|c').press('Tab');
    expect(note.caret).toBe('|c');
    expect(note.md).toBe('- a\n- [ ] b\n\n  c');
  });
  test('to the next cell in a table', () => {
    const note = openNote('| a | b |\n| --- | --- |\n| c | d |');
    note.view.dispatch(note.editor.state.tr.setSelection(TextSelection.create(note.doc, 4)));
    expect(note.caret).toBe('|a');
    expect(note.press('Tab').doc.resolve(note.editor.state.selection.from).parent.textContent).toBe('b');
  });
  test('but Ctrl+Tab is the browser\u2019s', () => {
    expect(openNote('- a\n- b|').key('Mod-Tab')).toBe(false);
  });
});

test('the Indent and Outdent buttons know when there is something to move', () => {
  const can = (md) => ['indent', 'outdent'].filter((name) => openNote(md).editor.can()[name]());
  expect(can('text|')).toEqual([]);
  expect(can('- a|')).toEqual(['outdent']);
  expect(can('- a\n- [ ] b|')).toEqual(['indent', 'outdent']);
  expect(can(code('a|'))).toEqual(['indent']);
  expect(can(code('  a|'))).toEqual(['indent', 'outdent']);
  const note = openNote('- a\n- [ ] b|');
  note.editor.commands.indent();
  expect(note.md).toBe('- a\n  - [ ] b');
  note.editor.commands.outdent();
  expect(note.md).toBe('- a\n- [ ] b');
});
