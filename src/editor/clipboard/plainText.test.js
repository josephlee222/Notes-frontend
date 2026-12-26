// Plain text on the clipboard: how it comes into a note, and what other programs get from one.
import { beforeAll, describe, expect, it, test, vi } from 'vitest';
import { Editor } from '@tiptap/core';
import { DOMParser as Reader } from '@tiptap/pm/model';
import { NodeSelection, TextSelection } from '@tiptap/pm/state';
import { CellSelection } from '@tiptap/pm/tables';
import { __parseFromClipboard as readClipboard } from '@tiptap/pm/view';
import { editorExtensions } from '../extensions';
import { MarkdownBridge } from '../markdown/bridge';
import { Paste } from '../plugins/paste';
import { FakeDOMParser, clipboard } from './dom.fake';
import { copyText } from './plainText';
import * as from from './fixtures';

beforeAll(async () => {
  vi.stubGlobal('DOMParser', FakeDOMParser);
  open('').focus(); // someone starts to write: the rest of the code is fetched
  await vi.dynamicImportSettled();
});

// The editor without a page, and what a browser does with a paste (as in ProseMirror's doPaste).
function open(md) {
  let bridge;
  const editor = new Editor({ element: null, content: { type: 'doc', content: [{ type: 'paragraph' }] }, extensions: [...editorExtensions(), Paste.configure({ getBridge: () => bridge, onFiles: () => {} })] });
  editor.view.updateState(editor.state.reconfigure({ plugins: editor.extensionManager.plugins }));
  bridge = new MarkdownBridge({ schema: editor.schema });
  editor.view.dispatch(editor.state.tr.replaceWith(0, editor.state.doc.content.size, bridge.load(md).content).setMeta('addToHistory', false));
  const at = (text, end = true) => {
    let pos = null;
    editor.state.doc.descendants((n, p) => {
      if (pos == null && n.isText && n.text.includes(text)) pos = p + n.text.indexOf(text) + (end ? text.length : 0);
    });
    return pos;
  };
  const select = (a, b = a) => editor.view.dispatch(editor.state.tr.setSelection(TextSelection.create(editor.state.doc, a, b)));
  const view = {
    get state() { return editor.state; },
    dispatch: (tr) => editor.view.dispatch(tr),
    someProp(name, f) {
      for (const { props } of editor.state.plugins) {
        const value = props[name] && f(props[name]);
        if (value) return value;
      }
      return undefined;
    },
  };
  return {
    editor,
    focus: () => view.someProp('handleDOMEvents', (on) => on.focus?.(view)),
    md: () => bridge.toMarkdown(editor.state.doc),
    /** Selects from the first `a` to the end of the first `b` (or puts the caret after `a`). */
    select: (a, b) => (b === undefined ? select(at(a)) : select(at(a, false), at(b))),
    copy: () => copyText(editor.state.selection.content(), editor.state.selection.$from),
    paste(data, plain = false) {
      const event = { clipboardData: clipboard(typeof data === 'string' ? { 'text/plain': data } : data) };
      const { $from } = editor.state.selection;
      const text = event.clipboardData.getData('text/plain');
      let slice;
      if (event.clipboardData.getData('text/html') && !plain && !$from.parent.type.spec.code) {
        let html = event.clipboardData.getData('text/html');
        view.someProp('transformPastedHTML', (f) => { html = f(html, view); });
        slice = Reader.fromSchema(editor.schema).parseSlice(new FakeDOMParser().parseFromString(html).body, { context: $from });
        view.someProp('transformPasted', (f) => { slice = f(slice, view, false); });
      } else slice = readClipboard(view, text, null, plain, $from);
      if (view.someProp('handlePaste', (f) => f(view, event, slice))) return;
      const one = !slice.openStart && !slice.openEnd && slice.content.childCount === 1 && slice.content.firstChild;
      view.dispatch((one ? editor.state.tr.replaceSelectionWith(one, plain) : editor.state.tr.replaceSelection(slice)).setMeta('paste', true).setMeta('uiEvent', 'paste'));
    },
  };
}

describe('plain text comes in as it is written', () => {
  const pasted = (text, into = 'x', plain = false) => {
    const e = open(into);
    e.select('x');
    e.paste(text, plain);
    e.editor.state.doc.check();
    const md = e.md();
    e.editor.commands.undo();
    expect(e.md()).toBe(into); // one Undo takes all of it back
    return md;
  };
  it('line ends are line breaks, an empty line starts a paragraph', () => {
    expect(pasted('Dear Bob,\r\nline two\r\n\r\nNew paragraph\r\n')).toBe('xDear Bob,\nline two\n\nNew paragraph');
  });
  it('one Undo leaves what was typed just before', () => {
    const e = open('x');
    e.select('x');
    e.editor.view.dispatch(e.editor.state.tr.insertText('typed '));
    e.paste('pasted');
    e.editor.commands.undo();
    expect(e.md()).toBe('xtyped');
  });
  it('Markdown is read, also with Windows line ends and with ticks as other programs write them', () => {
    expect(pasted('# Title\r\n- a **b**')).toBe('x\n\n# Title\n\n- a **b**');
    expect(pasted('☐ milk\n☑ eggs')).toBe('x\n\n- [ ] milk\n- [x] eggs');
    expect(pasted('[ ] milk\n  [x] skimmed')).toBe('x\n\n- [ ] milk\n  - [x] skimmed');
  });
  it('Ctrl+Shift+V takes the characters', () => {
    expect(pasted('# a\n**b**', 'x', true)).toBe('x# a\n\\*\\*b\\*\\*');
    expect(pasted('☐ a', 'x', true)).toBe('x☐ a');
  });
  it('in code everything stays text', () => {
    expect(pasted('# a\n\n- **b**', '```\nx\n```')).toBe('```\nx# a\n\n- **b**\n```');
    expect(pasted('**b**', '`x`')).toBe('`x**b**`');
  });
  test.each([
    ['a list item', '- x\n- y', '- xone\n  two\n\n  three\n- y'],
    ['a checklist item', '- [ ] x\n- [ ] y', '- [ ] xone\n  two\n\n  three\n- [ ] y'],
    ['a quote', '> x', '> xone\n> two\n>\n> three'],
    ['a heading', '## x\n\nafter', '## xone\n\ntwo\n\nthree\n\nafter'],
    ['a table cell', '| a | b |\n| - | - |\n| x | 2 |', '| a | b |\n| - | - |\n| xone<br>two<br>three | 2 |'],
  ])('into %s', (_, into, out) => {
    expect(pasted('one\ntwo\n\nthree', into)).toBe(out);
  });
  const ticks = { 'text/html': '<ul><li><input type="checkbox" checked>a</li><li><input type="checkbox">b</li></ul>', 'text/plain': 'a b' };
  const bullets = { 'text/html': '<ul><li>a<ul><li>c</li></ul></li><li>b</li></ul>', 'text/plain': 'a b' };
  test.each([
    ['after text', 'x', ticks, 'x\n\n- [x] a\n- [ ] b'],
    ['after a heading', '# x\n\nafter', bullets, '# x\n\n- a\n  - c\n- b\n\nafter'],
    ['in a quote', '> x', bullets, '> x\n>\n> - a\n>   - c\n> - b'],
    ['after an item', '1. x\n   - under\n2. y', bullets, '1. x\n   - under\n2. a\n   - c\n3. b\n4. y'],
    ['after a ticked one', '- [x] x\n- [ ] y', ticks, '- [x] x\n- [x] a\n- [ ] b\n- [ ] y'],
    ['of another kind goes under the item', '- x\n- y', ticks, '- x\n  - [x] a\n  - [ ] b\n- y'],
    ['as Markdown', '- [ ] x', '- [x] a\n- [ ] b', '- [ ] x\n- [x] a\n- [ ] b'],
  ])('a list stays whole: %s', (_, into, data, out) => expect(pasted(data, into)).toBe(out));
  it('… also before an item, in the middle of one and in an empty one', () => {
    const at = (move) => {
      const e = open('- [ ] x1\n- [ ] y');
      e.select('x');
      move(e.editor.commands);
      e.paste(ticks);
      e.editor.state.doc.check();
      return e.md();
    };
    expect(at((c) => c.setTextSelection(3))).toBe('- [x] a\n- [ ] b\n- [ ] x1\n- [ ] y');
    expect(at(() => {})).toBe('- [ ] x\n- [x] a\n- [ ] b\n- [ ] 1\n- [ ] y');
    expect(at((c) => c.deleteRange({ from: 3, to: 5 }))).toBe('- [x] a\n- [ ] b\n- [ ] y');
  });
  it('… and when its first or last item lacks something: the note can still be read back', () => {
    for (const html of ['<ul><li></li><li>b</li><li></li></ul>', '<ul><li>a</li><li><p></p><ul><li>c</li></ul></li></ul>'])
      for (const into of ['x', '- x\n- y', '> x']) {
        const md = pasted({ 'text/html': html, 'text/plain': 'b' }, into);
        expect(new MarkdownBridge().load(md).toString()).not.toContain('raw');
      }
  });
  it('behind code in a line only words are more of it', () => {
    expect(pasted({ 'text/html': '<p><b>word</b></p>', 'text/plain': 'word' }, '`x`')).toBe('`xword`');
    expect(pasted(bullets, '`x`')).toBe('`x`\n\n- a\n  - c\n- b');
    expect(pasted({ 'text/html': '<p data-pm-slice="1 1 []"><img src="/api/a.png" alt="pic"></p>', 'text/plain': 'pic' }, '`x`')).toBe('`x`![pic](/api/a.png)');
  });
  it('what was cut here comes back as it was: file cards, raw Markdown, dates, line ends', () => {
    const own = (inside, text = 'x') => ({ 'text/html': inside.replace(/>/, ' data-pm-slice="1 1 []">'), 'text/plain': text });
    const types = (data) => {
      const e = open('');
      e.paste(data);
      const out = [];
      e.editor.state.doc.descendants((n) => void (n.isLeaf && !n.isText && out.push(n.type.name)));
      return [out, e.md()];
    };
    expect(types(own('<p><a href="/api/a.pdf" data-attachment="" title="attachment 1 MB">📎 a.pdf</a> <code data-raw="">&lt;u&gt;</code></p>'))).toEqual([['attachment', 'rawInline'], '[📎 a.pdf](/api/a.pdf "attachment 1 MB") <u>']);
    expect(types({ 'text/html': '<pre data-pm-slice="0 0 []" data-raw="">&lt;details&gt;</pre><p>b</p>', 'text/plain': 'x' })).toEqual([['rawBlock'], '<details>\n\nb']);
    expect(types(own('<p><span date="2026-12-24" raw="due: 2026-12-24" data-due="2026-12-24">📅 2026-12-24</span> <span raw="# no" data-due="2026-12-24">x</span></p>'))[1]).toBe('due: 2026-12-24 📅 2026-12-24');
    const e = open('x\ny');
    e.editor.commands.setTextSelection(1);
    e.paste(own('<p>line<br></p>'));
    expect(e.md()).toBe('line\nx\ny');
  });
  test.each([
    [bullets, 'x\n\n- a\n  - c\n- b!\n\nlast'],
    ['# a\n\n**b** c', 'x\n\n# a\n\n**b** c!\n\nlast'],
    ['| a | b |\n| - | - |\n| c | d |', 'x\n\n| a | b |\n| - | - |\n| c | d |\n\n!\n\nlast'],
    ['# a\n\n```mermaid\ngraph\n```', 'x\n\n# a\n\n```mermaid\ngraph\n```\n\n!\n\nlast'],
    ['one\n\ntwo', 'xone\n\ntwo!\n\nlast'],
  ])('what is typed after a paste follows it, and does not run into the text below: %j', (data, out) => {
    const e = open('x\n\nlast');
    e.select('x');
    e.paste(data);
    e.editor.commands.undo();
    expect([e.md(), e.editor.state.doc.childCount]).toEqual(['x\n\nlast', 2]);
    e.paste(data);
    expect(e.md()).toBe(out.replace('\n\n!', '').replace('!', ''));
    e.editor.view.dispatch(e.editor.state.tr.insertText('!'));
    expect(e.md()).toBe(out);
  });
  it('a table from Excel into a table fills its cells, and only the first row is a header', () => {
    const e = open('| a | b |\n| - | - |\n| x | 2 |\n| 3 | 4 |');
    e.select('x');
    e.paste({ 'text/html': from.sheets, 'text/plain': 'Name\tQty\nRope\t3' });
    expect(e.md()).toBe('| a | b |\n| - | - |\n| Name | Qty |\n| Rope | **3** |');
    const kinds = e.editor.state.doc.firstChild.content.content.map((row) => row.firstChild.type.name);
    expect(kinds).toEqual(['tableHeader', 'tableCell', 'tableCell']);
  });
  it('from a code editor: Markdown as Markdown, one line as text, a program as a code block', () => {
    const vs = (lines, mode) => ({ 'text/html': from.vscode(lines), 'text/plain': lines.join('\n'), ...(mode && { 'vscode-editor-data': JSON.stringify({ mode }) }) });
    expect(pasted(vs(['# Title', '- a'], 'markdown'))).toBe('x\n\n# Title\n\n- a');
    expect(pasted(vs(['# Title', '- a']))).toBe('x\n\n# Title\n\n- a');
    expect(pasted(vs(['getName'], 'javascript'))).toBe('xgetName');
    expect(pasted(vs(['# go', 'run()'], 'python'))).toBe('x\n\n```python\n# go\nrun()\n```');
    expect(pasted(vs(['let a = 1;', 'b']))).toBe('x\n\n```\nlet a = 1;\nb\n```');
  });
});

describe('copying gives other programs readable text', () => {
  const NOTE = `# Trip

Bring **warm** things, see [the list](https://example.com/list) or https://example.com
and [[Packing|my packing note]] by 📅 2026-12-30, $x^2$

- [ ] milk
- [x] eggs
  - [ ] brown

3. three
4. four
   - sub

| a | b |
| - | - |
| 1<br>one | [2](https://example.com/2) |

\`\`\`js
let a = '*';
  b
\`\`\`

> said
> so
>
> twice

![beach.jpg](https://example.com/a.jpg) [📎 plan.pdf](/uploads/a.pdf "attachment 1 KB")

---

last`;
  it('a whole note', () => {
    const e = open(NOTE);
    e.editor.commands.selectAll();
    expect(e.copy()).toBe(`Trip

Bring warm things, see the list (https://example.com/list) or https://example.com
and my packing note by 📅 2026-12-30, x^2

[ ] milk
[x] eggs
  [ ] brown

3. three
4. four
   - sub

a\tb
1 one\t2 (https://example.com/2)

let a = '*';
  b

> said
> so
>
> twice

beach.jpg 📎 plan.pdf

---

last`);
  });
  it('from inside one paragraph, item, link or code block: just the text', () => {
    const e = open(NOTE);
    const copied = (a, b) => (e.select(a, b), e.copy());
    expect(copied('warm', 'things')).toBe('warm things');
    expect(copied('milk', 'milk')).toBe('milk');
    expect(copied('the list', 'the list')).toBe('the list');
    expect(copied("a = '*'", "a = '*'")).toBe("a = '*'");
    expect(copied('let a', '  b')).toBe("let a = '*';\n  b");
    expect(copied('1', 'one')).toBe('1\none');
  });
  it('part of a list has its marks, numbers and levels', () => {
    const e = open(NOTE);
    const copied = (a, b) => (e.select(a, b), e.copy());
    expect(copied('ggs', 'brown')).toBe('[x] ggs\n  [ ] brown');
    expect(copied('four', 'sub')).toBe('4. four\n   - sub');
  });
  it('cells, and one picture or file', () => {
    const e = open(NOTE);
    const cells = [];
    let file;
    e.editor.state.doc.descendants((n, p) => { if (/cell/.test(n.type.spec.tableRole)) cells.push(p); if (n.type.name === 'attachment') file = p; });
    const set = (sel) => e.editor.view.dispatch(e.editor.state.tr.setSelection(sel));
    set(CellSelection.create(e.editor.state.doc, cells[1], cells[3]));
    expect(e.copy()).toBe('b\n2 (https://example.com/2)');
    set(CellSelection.create(e.editor.state.doc, cells[0], cells[1]));
    expect(e.copy()).toBe('a\tb');
    set(NodeSelection.create(e.editor.state.doc, file));
    expect(e.copy()).toBe('📎 plan.pdf');
  });
  it('an empty paragraph is one more empty line, and comes back as one', () => {
    const e = open('a\n\nb');
    e.editor.view.dispatch(e.editor.state.tr.insert(3, e.editor.schema.nodes.paragraph.create()));
    e.editor.commands.selectAll();
    expect(e.copy()).toBe('a\n\n\nb');
    const again = open('');
    again.paste('a\n\n\nb');
    expect(again.editor.state.doc.childCount).toBe(3);
  });
});
