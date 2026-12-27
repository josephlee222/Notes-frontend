import { describe, test, expect, vi } from 'vitest';
import { Editor } from '@tiptap/core';
import { EditorState, TextSelection } from '@tiptap/pm/state';
import { openNote } from '../editor.fake';
import { editorExtensions } from '../extensions';
import { MarkdownBridge } from '../markdown/bridge';
import { isCardLine } from './cardLines';
import { ClosedBlocks, erase, goInside, leaveBlock, lineAfter, noteStart } from './closedBlocks';

const FILE = '[📎 doc.txt](/uploads/a.txt "attachment 5 B")';
const PICTURE = '![a cat](/uploads/a.png)';
const DIAGRAM = '```mermaid\ngraph TD; A-->B\n```';
const TABLE = '| a | b |\n| - | - |\n| 1 | 2 |';
const CLOSED = [['a file card', FILE], ['a voice note', '![🎤 memo](/uploads/a.webm)'], ['a picture', PICTURE], ['a diagram', DIAGRAM], ['a table', TABLE], ['a rule', '---'], ['maths', '$$\nx^2\n$$'], ['raw Markdown', '<div>x</div>']];

// The page as far as these functions ask it: which code blocks show as a drawing (every one, unless `open`).
const page = (open = false) => ({ editable: true, nodeDOM: () => ({ querySelector: () => (open ? null : {}) }) });

// The editor without a page. ‸ is the caret; a line with nothing but the caret is an empty line.
function setup(md, drawings = page()) {
  const editor = new Editor({ element: null, content: { type: 'doc', content: [{ type: 'paragraph' }] }, extensions: [...editorExtensions(), ClosedBlocks] });
  const { plugins } = editor.extensionManager;
  plugins.forEach((p) => /closedBlocks/.test(p.key) && p.spec.view?.(drawings));
  const bridge = new MarkdownBridge({ schema: editor.schema });
  let doc = bridge.load(md.replace('‸', 'CARET'));
  const find = () => {
    let at = null;
    doc.descendants((n, p) => {
      if (n.isText && n.text.includes('CARET')) at = p + n.text.indexOf('CARET');
    });
    return at;
  };
  const at = find();
  if (at != null) doc = EditorState.create({ doc }).tr.delete(at, at + 5).doc;
  editor.view.updateState(EditorState.create({ doc, plugins, selection: at == null ? undefined : TextSelection.create(doc, at) }));
  return {
    editor,
    get state() {
      return editor.state;
    },
    md: () => bridge.toMarkdown(editor.state.doc),
    /** The document with `|` for the caret, or [what] is selected. */
    at() {
      const { selection, doc: now } = editor.state;
      if (selection.node) return `[${selection.node.type.name}]`;
      if (selection.constructor.name.includes('CellSelection')) return `[${selection.ranges.length} cells]`;
      return `${selection.$head.parent.textBetween(0, selection.$head.parentOffset)}|${selection.$head.parent.textBetween(selection.$head.parentOffset, selection.$head.parent.content.size)}${now.childCount ? ` in block ${selection.$head.index(0) + 1} of ${now.childCount}` : ''}`;
    },
    run: (tr) => (tr ? (editor.view.dispatch(tr), true) : false),
    erase(dir = -1) {
      return this.run(erase(editor.state, dir, drawings));
    },
  };
}

describe('Backspace and Delete next to a closed block', () => {
  test.each(CLOSED)('on the last, empty line under %s: selects it, and then the line stays', (_name, md) => {
    const e = setup(`Intro\n\n${md}\n\n‸`);
    expect(e.erase()).toBe(true);
    expect(e.at()).toMatch(/^\[/);
    expect(e.state.doc.childCount).toBe(3);
    if (e.state.selection.node && !e.erase()) e.editor.commands.deleteSelection();
    else if (!e.state.selection.node) e.editor.commands.deleteTable();
    expect(e.at()).toBe('| in block 2 of 2');
    expect(e.md()).toBe('Intro');
  });
  test.each(CLOSED)('at the start of text under %s: selects it and the text stays where it is', (_name, md) => {
    const e = setup(`Intro\n\n${md}\n\n‸Below`);
    expect(e.erase()).toBe(true);
    expect(e.at()).toMatch(/^\[/);
    expect(e.md()).toBe(`Intro\n\n${md}\n\nBelow`);
  });
  test.each(CLOSED)('Delete at the end of the text above %s selects it', (_name, md) => {
    const e = setup(`Intro‸\n\n${md}\n\nBelow`);
    expect(e.erase(1)).toBe(true);
    expect(e.at()).toMatch(/^\[/);
    expect(e.md()).toBe(`Intro\n\n${md}\n\nBelow`);
  });
  test('an empty line between two things just goes, and the caret is before the text that moves up', () => {
    const e = setup(`${FILE}\n\n‸\n\nBelow`);
    e.erase();
    expect(e.at()).toBe('|Below in block 2 of 2');
    e.erase();
    expect(e.at()).toBe('[attachment]');
    e.erase();
    expect(e.at()).toBe('|Below in block 1 of 1');
    expect(e.md()).toBe('Below');
  });
  test('an empty line between two cards goes, and the one above is selected', () => {
    const e = setup(`${FILE}\n\n‸\n\n${PICTURE}`);
    e.erase();
    expect(e.at()).toBe('[attachment]');
    expect(e.state.doc.childCount).toBe(2);
  });
  test('Delete on an empty line above a card: the line goes and the card is selected', () => {
    const e = setup(`Intro\n\n‸\n\n${FILE}`);
    e.erase(1);
    expect(e.at()).toBe('[attachment]');
    expect(e.state.selection.from).toBe(8);
    expect(e.state.doc.childCount).toBe(2);
  });
  test('a picture alone on its line is selected from right after it too', () => {
    const e = setup(PICTURE);
    e.run(e.state.tr.setSelection(TextSelection.create(e.state.doc, 2)));
    e.erase();
    expect(e.at()).toBe('[image]');
  });
  test('finds the card that ends a list or a quote above', () => {
    for (const md of [`- a\n- ${FILE}`, `> a\n>\n> ${FILE}`]) {
      const e = setup(`${md}\n\n‸Below`);
      e.erase();
      expect(e.at()).toBe('[attachment]');
    }
  });
  test('text, code that shows as code and the middle of a line are left to the editor', () => {
    expect(setup('Intro\n\n‸Below').erase()).toBe(false);
    expect(setup(`${FILE}\n\nBe‸low`).erase()).toBe(false);
    expect(setup('```js\nx\n```\n\n‸Below', page(true)).erase()).toBe(false);
    expect(setup(`${DIAGRAM}\n\n‸Below`, page(true)).erase()).toBe(false);
    expect(setup(`${FILE}\n\n- ‸item`).erase()).toBe(false);
  });
});

// Android's keyboards send no Backspace key, only what the browser is about to do.
describe('Backspace from a phone keyboard', () => {
  function press(e, more = {}) {
    vi.stubGlobal('KeyboardEvent', class { constructor(_type, init) { Object.assign(this, init); } });
    const { plugins } = e.editor.extensionManager;
    const view = { ...page(), state: e.state, composing: false, someProp: (name, f) => plugins.some((p) => p.props[name] && f(p.props[name].bind(p))) };
    const event = { inputType: 'deleteContentBackward', cancelable: true, preventDefault: vi.fn(), ...more };
    const own = plugins.find((p) => /closedBlocks/.test(p.key) && p.props.handleDOMEvents);
    const done = own.props.handleDOMEvents.beforeinput.call(own, view, event);
    vi.unstubAllGlobals();
    expect(event.preventDefault).toHaveBeenCalledTimes(done ? 1 : 0);
    return done;
  }
  // (The keys ask the real page what shows as a drawing.)
  test.each(CLOSED.filter(([name]) => name !== 'a diagram'))('selects %s, then deletes it, and the text below stays', (_name, md) => {
    const e = setup(`Intro\n\n${md}\n\n‸Below`);
    expect(press(e)).toBe(true);
    expect(e.at()).toMatch(/^\[/);
    expect(press(e)).toBe(true);
    expect(e.md()).toBe('Intro\n\nBelow');
  });
  test('in text, and in the middle of a word being put together, the browser does it', () => {
    expect(press(setup('Intro\n\n‸Below'))).toBe(false);
    expect(press(setup(`${FILE}\n\n‸Below`), { cancelable: false })).toBe(false);
  });
});

describe('the caret stays out of what is folded away', () => {
  const inCode = (e) => {
    let at;
    e.state.doc.descendants((n, p) => {
      if (n.type.name === 'codeBlock') at = p + 4;
    });
    return at;
  };
  const go = (e, pos, mark = (tr) => tr) => e.run(mark(e.state.tr.setSelection(TextSelection.create(e.state.doc, pos))));

  test('it goes to the text after a diagram, or to a new line that writes nothing', () => {
    const e = setup(`${DIAGRAM}\n\nBelow`);
    go(e, inCode(e));
    expect(e.at()).toBe('|Below in block 2 of 2');
    const last = setup(`Intro\n\n${DIAGRAM}`);
    go(last, inCode(last));
    expect(last.at()).toBe('| in block 3 of 3');
    expect(last.md()).toBe(`Intro\n\n${DIAGRAM}`);
    expect(last.editor.can().undo()).toBe(false);
  });
  test('coming from below it goes on to the text above, and a tap goes below', () => {
    const up = setup(`Intro\n\n${DIAGRAM}\n\n- ‸Below`);
    go(up, inCode(up));
    expect(up.at()).toBe('Intro| in block 1 of 3');
    const first = setup(`${DIAGRAM}\n\n‸Below`);
    go(first, inCode(first));
    expect(first.at()).toBe('| in block 1 of 3');
    expect(first.md()).toBe(`${DIAGRAM}\n\nBelow`);
    const tap = setup(`Intro\n\n${DIAGRAM}\n\nBelow‸`);
    go(tap, inCode(tap), (tr) => tr.setMeta('pointer', true));
    expect(tap.at()).toBe('|Below in block 3 of 3');
  });
  test('the same for the line of a card', () => {
    const e = setup(`Intro\n\n${FILE}`);
    go(e, 9);
    expect(e.at()).toBe('| in block 3 of 3');
  });
  test('it can go in when the source opens for it, and stays while it moves in there', () => {
    const e = setup(`Intro\n\n${DIAGRAM}`);
    go(e, inCode(e), goInside);
    expect(e.at()).toBe('gra|ph TD; A-->B in block 2 of 2');
    go(e, inCode(e) + 1);
    expect(e.at()).toBe('grap|h TD; A-->B in block 2 of 2');
    go(e, 2);
    go(e, inCode(e));
    expect(e.at()).toBe('| in block 3 of 3');
  });
  test('closing the source takes it out', () => {
    const e = setup(`${DIAGRAM}\n\nBelow`);
    go(e, inCode(e), goInside);
    leaveBlock({ state: e.state, view: { dispatch: e.run } }, 0);
    expect(e.at()).toBe('|Below in block 2 of 2');
  });
  test('selecting on into a diagram takes in all of it', () => {
    const e = setup(`Intro\n\n${DIAGRAM}\n\nBelow`);
    e.run(e.state.tr.setSelection(TextSelection.create(e.state.doc, 3, inCode(e))));
    expect(e.state.selection.head).toBe(e.state.doc.child(0).nodeSize + e.state.doc.child(1).nodeSize - 1);
  });
  test('an open source and ordinary code are like any text', () => {
    const e = setup(`Intro\n\n${DIAGRAM}`, page(true));
    go(e, inCode(e));
    expect(e.at()).toBe('gra|ph TD; A-->B in block 2 of 2');
  });
});

describe('a tap below the last block', () => {
  // The last block is drawn from y 100 to 120.
  const tap = (md, clientY) => {
    const e = setup(md);
    vi.stubGlobal('Element', class {});
    const dom = Object.assign(new Element(), { getBoundingClientRect: () => ({ top: 100, bottom: 120 }) });
    const { handleClick } = e.editor.extensionManager.plugins.find((p) => /closedBlocks/.test(p.key)).props;
    const focus = vi.fn();
    const view = { editable: true, state: e.state, nodeDOM: () => dom, dispatch: (tr) => e.run(tr), focus };
    const taken = handleClick(view, 0, { clientY });
    vi.unstubAllGlobals();
    // (`focus` is what puts the browser's caret where the editor has it.)
    return [taken, focus.mock.calls.length, e.at()];
  };
  test('opens a line and goes there', () => expect(tap(FILE, 160)).toEqual([true, 1, '| in block 2 of 2']));
  test('goes to the line that coming into the note has just opened', () => {
    expect(tap(`${FILE}\n\n‸`, 160)).toEqual([true, 1, '| in block 2 of 2']);
    expect(tap(`${FILE}\n\n‸`, 110)).toEqual([true, 1, '| in block 2 of 2']);
  });
  test('a tap on the card, or below text, is the usual one', () => {
    expect(tap(FILE, 110)[0]).toBe(false);
    expect(tap(`${FILE}\n\nText‸`, 160)[0]).toBe(false);
  });
});

describe('a line the editor opens between two closed blocks', () => {
  const NOTE = `Intro\n\n${FILE}\n\n${DIAGRAM}\n\n\n\nBelow`;
  const opened = () => {
    const e = setup(NOTE);
    e.run(e.state.tr.setSelection(TextSelection.create(e.state.doc, e.state.doc.child(0).nodeSize + 1)));
    expect(e.at()).toBe('| in block 3 of 7');
    return e;
  };
  test('is no part of the note, also when something else is edited', () => {
    const e = opened();
    expect(e.md()).toBe(NOTE);
    e.run(e.state.tr.insertText('X', 1));
    expect(e.md()).toBe(`X${NOTE}`);
  });
  test('until something is in it', () => {
    const e = opened();
    expect(e.md()).toBe(NOTE); // (the page asks after every change)
    e.run(e.state.tr.insertText('x'));
    expect(e.md()).toBe(NOTE.replace('```mermaid', 'x\n\n```mermaid'));
    e.run(e.state.tr.delete(e.state.selection.head - 1, e.state.selection.head));
    expect(e.md()).toBe(NOTE);
    e.run(e.state.tr.insertText('x'));
    e.run(e.state.tr.split(e.state.selection.head));
    expect(e.md()).toBe(NOTE.replace('```mermaid', 'x\n\n\n```mermaid'));
  });
  test('in a live note it stays while the caret is here, and is not in the text of the others', () => {
    const b = new MarkdownBridge();
    const state = EditorState.create({ doc: b.load(`${FILE}\n\n${PICTURE}`) });
    const { tr } = state;
    lineAfter(tr, 1);
    expect(b.toMarkdown(tr.doc)).toBe(`${FILE}\n\n${PICTURE}`);
    const at = tr.selection.head;
    const theirs = `${FILE}\n\n${PICTURE}\n\nmore`;
    for (const c of b.splice(tr.doc, theirs, [at, at])) tr.replace(c.from, c.to, c.slice);
    b.adopt(tr.doc);
    expect(tr.doc.childCount).toBe(4);
    tr.insertText('!', tr.doc.content.size - 1);
    expect(b.toMarkdown(tr.doc)).toBe(`${theirs}!`);
  });
});

describe('arrow down at the end of code changes nothing', () => {
  test.each([
    ['in a quote', '> ```\n> x|\n> ```\n\nBelow', '|Below'],
    ['in a list item', '- a\n  ```\n  x|\n  ```\n- b', '|b'],
    ['on its own', '```\nx|\n```\n\nBelow', '|Below'],
    ['at the end of the note, in a quote', 'a\n\n> ```\n> x|\n> ```', '|'],
  ])('%s', (_name, note, caret) => {
    const e = openNote(note, [ClosedBlocks]).press('ArrowDown');
    expect(e.caret).toBe(caret);
    expect(e.md).toBe(note.replace('|', ''));
  });
});

describe('the start of the note', () => {
  test.each(CLOSED.filter(([name]) => name !== 'a table'))('%s first: a line above it', (_name, md) => {
    const e = setup(`${md}\n\nBelow`);
    e.run(noteStart(e.state.tr, page()));
    expect(e.at()).toBe('| in block 1 of 3');
    expect(e.md()).toBe(`${md}\n\nBelow`);
  });
  test('text, a list or a table first: there', () => {
    for (const [md, at] of [['One\n\nTwo', '|One in block 1 of 2'], ['- one', '|one in block 1 of 1'], [TABLE, '|a in block 1 of 1']]) {
      const e = setup(md);
      e.run(noteStart(e.state.tr, page()));
      expect(e.at()).toBe(at);
    }
  });
});

// The line the caret gets after an uploaded file card.
describe('a line after a card', () => {
  const load = (md) => {
    const b = new MarkdownBridge();
    const doc = b.load(md);
    return { b, state: EditorState.create({ doc, selection: TextSelection.atEnd(doc) }) };
  };
  test('a note that is only a file card gets an empty line with the caret, and no Markdown changes', () => {
    const { b, state } = load(FILE);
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
    const { state } = load(FILE);
    const tr = state.tr;
    lineAfter(tr, 1);
    const size = tr.doc.childCount;
    lineAfter(tr, 1);
    expect(tr.doc.childCount).toBe(size);
  });
  test('a card in the middle gets a line before the next paragraph', () => {
    const { b, state } = load(`Before\n\n${FILE}\n\nAfter`);
    const tr = state.tr;
    const pos = state.doc.child(0).nodeSize + 1;
    expect(lineAfter(tr, pos)).toBe(true);
    tr.insertText('typed');
    expect(b.toMarkdown(tr.doc)).toBe(`Before\n\n${FILE}\n\ntyped\n\nAfter`);
  });
  test('text blocks are left alone', () => {
    const { state } = load('Just text');
    const tr = state.tr;
    expect(lineAfter(tr, 2)).toBe(false);
    expect(tr.docChanged).toBe(false);
  });
});
