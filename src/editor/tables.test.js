// Tables in the editor: whatever is typed, pasted or put in a cell is still in the saved Markdown.
import { describe, expect, it, test, vi } from 'vitest';
import { Editor } from '@tiptap/core';
import { Fragment, Slice } from '@tiptap/pm/model';
import { TextSelection } from '@tiptap/pm/state';
import { editorExtensions, FEATURES } from './extensions';
import { MarkdownBridge } from './markdown/bridge';
import { cellLines } from './extensions/tables';
import { Paste } from './plugins/paste';
import { insertAtTable, putTable, removeTable, sliceForCell, tableAt } from './tables';

const TABLE = '| a | b |\n| - | - |\n| 1 | 2 |';

// The editor without a page: its document, commands and undo, as in the app.
function open(md) {
  const editor = new Editor({ element: null, content: { type: 'doc', content: [{ type: 'paragraph' }] }, extensions: editorExtensions() });
  editor.view.updateState(editor.state.reconfigure({ plugins: editor.extensionManager.plugins })); // undo, input rules
  const bridge = new MarkdownBridge({ schema: editor.schema });
  const set = (text) => {
    const doc = bridge.load(text);
    editor.view.dispatch(editor.state.tr.replaceWith(0, editor.state.doc.content.size, doc.content).setMeta('addToHistory', false));
  };
  set(md);
  return {
    editor,
    bridge,
    schema: editor.schema,
    md: () => bridge.toMarkdown(editor.state.doc),
    /** Puts the caret after the first place with this text. */
    caret(text) {
      let at = null;
      editor.state.doc.descendants((n, p) => {
        if (at == null && n.isText && n.text.includes(text)) at = p + n.text.indexOf(text) + text.length;
      });
      editor.view.dispatch(editor.state.tr.setSelection(TextSelection.create(editor.state.doc, at)));
    },
    run: (tr) => tr && editor.view.dispatch(tr),
  };
}
const type = (e, text) => e.editor.view.dispatch(e.editor.state.tr.insertText(text));

describe('a table cell holds lines of text', () => {
  test.each(['toggleBulletList', 'toggleOrderedList', 'toggleTaskList', 'toggleBlockquote', 'toggleCodeBlock', 'toggleHeading'])('%s does nothing in one', (name) => {
    const e = open(TABLE);
    e.caret('1');
    e.editor.commands[name]({ level: 2 });
    type(e, 'x');
    expect(e.md()).toBe('| a | b |\n| - | - |\n| 1x | 2 |');
  });

  it('Enter starts a line, written as <br>, and reads back', () => {
    const e = open(TABLE);
    e.caret('1');
    e.editor.commands.splitBlock();
    type(e, 'one');
    e.editor.commands.setHardBreak();
    type(e, 'two');
    const md = e.md();
    expect(md).toBe('| a | b |\n| - | - |\n| 1<br>one<br>two | 2 |');
    const again = open(md);
    again.caret('two');
    type(again, '!');
    expect(again.md()).toBe('| a | b |\n| - | - |\n| 1<br>one<br>two! | 2 |');
  });

  it('typing --- in one doesn’t cut the table in two', async () => {
    const e = open(TABLE.replace('1', '1 '));
    e.caret('1');
    e.editor.commands.splitBlock();
    e.editor.commands.insertContent({ type: 'text', text: '---' }, { applyInputRules: true });
    await new Promise((r) => setTimeout(r, 5));
    expect(e.md()).toBe('| a | b |\n| - | - |\n| 1<br>--- | 2 |');
  });

  it('keeps <br> that was in the note, also inside bold', () => {
    const e = open('| a | b |\n| - | - |\n| **x<br/>y** | 2 |');
    e.caret('2');
    type(e, '!');
    expect(e.md()).toBe('| a | b |\n| - | - |\n| **x**<br>**y** | 2! |');
  });

  it('a | in a link, a formula or a line is escaped, so the row keeps its cells', () => {
    const e = open('| a | b |\n| - | - |\n| [[Note\\|x]] | $\\|x\\|$ $a \\vert b$ |');
    e.caret('b');
    type(e, '|');
    const md = e.md();
    expect(md).toBe('| a | b\\| |\n| - | - |\n| [[Note\\|x]] | $\\|x\\|$ $a \\vert b$ |');
    const f = open(TABLE);
    f.caret('1');
    f.run(f.editor.state.tr.insert(f.editor.state.selection.from, f.schema.nodes.mathInline.create({ latex: 'a|b' })));
    expect(f.md()).toBe('| a | b |\n| - | - |\n| 1$a\\vert{}b$ | 2 |');
  });

  it('also after a backslash that is itself escaped', () => {
    const e = open(TABLE);
    e.caret('1');
    const { mathInline, wikiLink } = e.schema.nodes;
    e.run(e.editor.state.tr.insert(e.editor.state.selection.from, [mathInline.create({ latex: 'a\\\\|b' }), wikiLink.create({ target: 'C:\\\\', alias: 'disk' })]));
    const md = e.md();
    expect(md).toBe('| a | b |\n| - | - |\n| 1$a\\\\\\vert{}b$[[C:\\\\\\|disk]] | 2 |');
    expect(open(md).editor.state.doc.firstChild.child(1).child(1).textContent).toBe('2');
  });

  // Every block the schema has, put in a cell with text in it: none may stop the note from being written.
  it('any block turned into lines keeps all its text', () => {
    const e = open('');
    const { nodes: n } = e.schema;
    const p = (t) => n.paragraph.create(null, e.schema.text(t));
    const blocks = Fragment.from([
      n.heading.create({ level: 2 }, e.schema.text('head')),
      n.bulletList.create(null, n.listItem.create(null, [p('one'), n.orderedList.create(null, n.listItem.create(null, p('deep')))])),
      n.taskList.create(null, n.taskItem.create({ checked: true }, p('done'))),
      n.blockquote.create(null, p('quote')),
      n.codeBlock.create(null, e.schema.text('l1\nl2')),
      n.table.create(null, n.tableRow.create(null, [n.tableCell.create(null, p('in')), n.tableCell.create(null, p('ner'))])),
      n.mathBlock.create({ latex: 'x^2' }),
      n.horizontalRule.create(),
      n.rawBlock.create({ src: '<div>raw</div>' }),
    ]);
    const text = cellLines(blocks, e.schema).map((l) => l.textContent);
    expect(text).toEqual(['head', 'one', 'deep', 'done', 'quote', 'l1', 'l2', 'in', 'ner', '$$', 'x^2', '$$', '<div>raw</div>']);
  });
});

describe('pasting in a cell', () => {
  const paste = (e, md) => {
    const slice = sliceForCell(new Slice(Fragment.from(e.bridge.fragment(md)), 0, 0), e.schema);
    e.run(e.editor.state.tr.replaceSelection(slice));
  };
  it('a list goes in as lines', () => {
    const e = open(TABLE);
    e.caret('1');
    paste(e, '- one\n- two\n  - three');
    expect(e.md()).toBe('| a | b |\n| - | - |\n| 1one<br>two<br>three | 2 |');
  });
  it('what counts for a drop is where it lands, not where the caret is', () => {
    const e = open(`${TABLE}\n\nend`);
    const at = (text) => { e.caret(text); return e.editor.state.selection.from; };
    const [cell, line] = [at('1'), at('end')];
    const { handleDOMEvents, transformPasted } = Paste.config.addProseMirrorPlugins.call({ options: {} })[0].props;
    const list = new Slice(Fragment.from(e.bridge.fragment('- one\n- two')), 0, 0);
    const kinds = (caret, pos) => {
      e.run(e.editor.state.tr.setSelection(TextSelection.create(e.editor.state.doc, caret)));
      const view = { state: e.editor.state, posAtCoords: () => ({ pos }) };
      if (pos) handleDOMEvents.drop(view, {});
      return transformPasted(list, view).content.content.map((n) => n.type.name);
    };
    expect(kinds(line)).toEqual(['bulletList']);
    expect(kinds(cell)).toEqual(['paragraph', 'paragraph']);
    expect(kinds(line, cell)).toEqual(['paragraph', 'paragraph']);
    expect(kinds(cell, line)).toEqual(['bulletList']);
  });
  it('leaves one line and tables to the editor', () => {
    const e = open(TABLE);
    for (const md of ['some **bold**', TABLE]) {
      const slice = new Slice(Fragment.from(e.bridge.fragment(md)), 0, 0);
      expect(sliceForCell(slice, e.schema)).toBe(slice);
    }
  });
});

describe('merged cells, from a pasted table', () => {
  it('are written as cells of their own, so no text is dropped', () => {
    const e = open('');
    const { table, tableRow: row, tableHeader: th, tableCell: td, paragraph } = e.schema.nodes;
    const p = (t) => paragraph.create(null, e.schema.text(t));
    const merged = table.create(null, [
      row.create(null, [th.create({ colspan: 2 }, p('h1')), th.create(null, p('h2'))]),
      row.create(null, [td.create({ rowspan: 2 }, p('tall')), td.create(null, p('b')), td.create(null, p('c'))]),
      row.create(null, [td.create(null, p('d')), td.create(null, p('e'))]),
    ]);
    e.run(e.editor.state.tr.replaceWith(0, e.editor.state.doc.content.size, merged));
    expect(e.md()).toBe('| h1 | | h2 |\n| - | - | - |\n| tall | b | c |\n| | d | e |');
  });
});

describe('the table window', () => {
  const note = `before\n\n${TABLE}\n\nafter`;
  it('changes the table the caret is in, and one undo takes it back', () => {
    const e = open(note);
    e.caret('2');
    type(e, 'x');
    e.run(putTable(e.editor.state, e.bridge.fragment('| a | b |\n| :-- | --: |\n| 1 | 9 |\n| 3 | 4 |')[0]));
    expect(e.md()).toBe('before\n\n| a | b |\n| :- | -: |\n| 1 | 9 |\n| 3 | 4 |\n\nafter');
    expect(e.editor.state.selection.$from.parent.textContent).toBe('9'); // still in its cell
    e.editor.commands.undo();
    expect(e.md()).toBe(note.replace('2', '2x'));
  });
  it('does nothing when nothing changed', () => {
    const e = open(note);
    e.caret('2');
    expect(putTable(e.editor.state, e.bridge.fragment(TABLE)[0])).toBe(null);
  });
  it('keeps what was typed there when it no longer reads as a table', () => {
    const e = open(note);
    e.caret('2');
    e.run(putTable(e.editor.state, e.schema.nodes.rawBlock.create({ src: '| a\n| 9' })));
    expect(e.md()).toBe('before\n\n| a\n| 9\n\nafter');
  });
  it('puts a new one at the caret, with the caret in its first cell', () => {
    const e = open('before\n\nafter');
    e.caret('before');
    e.run(putTable(e.editor.state, e.bridge.fragment(TABLE)[0]));
    expect(e.md()).toBe(note);
    expect(tableAt(e.editor.state)).toMatchObject({ row: 0, col: 0 });
    expect(e.editor.state.selection.$from.parent.textContent).toBe('a');
  });
  it('leaves a line to go on from after a new one at the end', () => {
    const e = open('only');
    e.caret('only');
    e.run(putTable(e.editor.state, e.bridge.fragment(TABLE)[0]));
    expect(e.md()).toBe(`only\n\n${TABLE}`);
    expect(e.editor.state.doc.lastChild).toMatchObject({ type: { name: 'paragraph' }, childCount: 0 });
  });
  it('takes a table out, also when it is the whole note, and undo brings it back', () => {
    for (const [md, left] of [[note, 'before\n\nafter'], [TABLE, '']]) {
      const e = open(md);
      e.caret('1');
      e.run(removeTable(e.editor.state));
      expect(e.md().trim()).toBe(left);
      e.editor.commands.undo();
      expect(e.md()).toBe(md);
    }
  });
});

describe('putting Markdown in while the caret is in a table', () => {
  const insert = (e, md) => e.run(insertAtTable(e.editor.state, e.bridge.fragment(md)));
  it('a picture goes in the cell', () => {
    const e = open(TABLE);
    e.caret('1');
    insert(e, '![x](/uploads/a.png)');
    expect(e.md()).toBe('| a | b |\n| - | - |\n| 1<br>![x](/uploads/a.png) | 2 |');
  });
  it('other blocks go after the table', () => {
    const e = open(`${TABLE}\n\nend`);
    e.caret('1');
    insert(e, '```mermaid\ngraph TD\n```');
    expect(e.md()).toBe(`${TABLE}\n\n\`\`\`mermaid\ngraph TD\n\`\`\`\n\nend`);
  });
});

describe('a block that can’t be written', () => {
  it('is saved as its text, and the note says so until it is mended', () => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {});
    let broken = true;
    const faulty = { name: 'faulty', toMdast: { heading: (node, ctx) => { if (broken) throw new Error('no'); return { type: 'heading', depth: 2, children: ctx.inline(node) }; } } };
    const b = new MarkdownBridge({ features: [faulty, ...FEATURES] });
    const doc = b.load('## one\n\ntext');
    const { schema } = b;
    const edit = (d) => d.copy(Fragment.from([schema.nodes.heading.create({ level: 2 }, schema.text(`${d.child(0).textContent}!`)), d.child(1)]));
    const next = edit(doc);
    expect(b.toMarkdown(next)).toBe('one!\n\ntext');
    expect(b.plain).toBe(true);
    broken = false;
    expect(b.toMarkdown(edit(next))).toBe('## one!!\n\ntext');
    expect(b.plain).toBe(false);
    quiet.mockRestore();
  });

  it('a node without Markdown of its own is written as its text', () => {
    const b = new MarkdownBridge({ features: FEATURES.map((f) => (f.name === 'blocks' ? { ...f, toMdast: {} } : f)) });
    const { blockquote, paragraph } = b.schema.nodes;
    expect(b.serializeBlock(blockquote.create(null, [paragraph.create(null, b.schema.text('x')), paragraph.create(null, b.schema.text('y'))]))).toBe('x\ny');
  });
});

describe('redo', () => {
  const keys = (e) => Object.assign({}, ...e.editor.extensionManager.extensions.filter((x) => x.name === 'undoRedo').map((x) => x.config.addKeyboardShortcuts.call({ ...x, editor: e.editor, parent: x.parent.config.addKeyboardShortcuts.bind({ editor: e.editor }) })));
  it('with nothing left to redo takes the key, so Undo doesn’t get it', () => {
    const e = open('a');
    e.caret('a');
    type(e, 'b');
    const k = keys(e);
    expect(k['Shift-Mod-z']()).toBe(true);
    expect(e.md()).toBe('ab');
    k['Mod-z']();
    expect(e.md()).toBe('a');
    k['Mod-y']();
    expect(e.md()).toBe('ab');
  });
});
