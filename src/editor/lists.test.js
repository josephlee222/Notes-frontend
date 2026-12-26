import { describe, expect, test } from 'vitest';
import { Fragment, Slice } from '@tiptap/pm/model';
import { AllSelection, TextSelection } from '@tiptap/pm/state';
import { openNote } from './editor.fake';
import { isListOn } from './lists';
import { MarkdownBridge } from './markdown/bridge';
import { outsideChange } from './outsideChange';
import { isChecklist } from '../components/checklist';

const kinds = (doc) => doc.content.content.map((n) => n.type.name);
/** What a note reads after keys were pressed in it. */
const after = (note, ...keys) => openNote(note).press(...keys).md;

describe('lists with both kinds of item', () => {
  test.each([
    ['- [ ] a\n- b\n- [x] c', 'bulletList'],
    ['1. [ ] a\n2. [x] b', 'orderedList'],
    ['3) a\n4) [x] b', 'orderedList'],
    ['- [ ] a\n  - b\n  - [ ] c\n- [x] d', 'taskList'],
    ['* [ ] a\n\n* b\n\n  more', 'bulletList'],
  ])('%j opens as a list and is written back the same', (md, type) => {
    const note = openNote(md);
    expect(kinds(note.doc)).toEqual([type]);
    expect(note.bridge.serializeBlock(note.doc.firstChild)).toBe(md);
  });
  test('untouched ones stay byte for byte', () => {
    const odd = '* [ ]   a\n* b\n1) [X] c\n2) d';
    expect(openNote(`${odd}\n\nnext|`).type('!').md).toBe(`${odd}\n\nnext!`);
  });
  test('a checklist and a bullet list are read as before', () => {
    expect(kinds(openNote('- [ ] a\n- [x] b\n\ntext\n\n- c').doc)).toEqual(['taskList', 'paragraph', 'bulletList']);
  });
  test('items that start with a heading or code stay as typed', () => {
    expect(kinds(openNote('- # a\n- [ ] b').doc)).toEqual(['rawBlock']);
  });
  test('the list view still finds a checklist, and only there', () => {
    const note = openNote('- [ ] a\n- [x] b|').press('Enter').type('c');
    expect(isChecklist(note.md)).toBe(true);
    expect(isChecklist(note.press('Mod-Shift-9', 'Enter', 'Enter').md)).toBe(false);
  });
});

describe('Enter', () => {
  test('makes an item of the same kind, unticked', () => {
    expect(openNote('- [x] a|\n- b').press('Enter').type('x').md).toBe('- [x] a\n- [ ] x\n- b');
    expect(openNote('- [ ] a\n- b|').press('Enter').type('x').md).toBe('- [ ] a\n- b\n- x');
    expect(openNote('- [x] a|\n- [ ] b').press('Enter').type('x').md).toBe('- [x] a\n- [ ] x\n- [ ] b');
    expect(openNote('1. [x] a|').press('Enter').type('x').md).toBe('1. [x] a\n2. [ ] x');
  });
  test('twice goes back to the outer list, whatever its kind', () => {
    expect(openNote('- [ ] a\n  - b|').press('Enter', 'Enter').type('x').md).toBe('- [ ] a\n  - b\n- [ ] x');
    expect(openNote('- a\n  - [ ] b|').press('Enter', 'Enter').type('x').md).toBe('- a\n  - [ ] b\n- x');
    expect(openNote('- [ ] a\n- b|').press('Enter', 'Enter').type('x').md).toBe('- [ ] a\n- b\n\nx');
  });
  test('with Ctrl or Cmd ticks the item the caret is in, and breaks the line elsewhere', () => {
    const note = openNote('- [ ] a\n  1. [ ] b|\n- c').press('Mod-Enter');
    expect(note.md).toBe('- [ ] a\n  1. [x] b\n- c');
    expect(note.caret).toBe('b|');
    expect(note.press('Mod-Enter').md).toBe('- [ ] a\n  1. [ ] b\n- c');
    expect(openNote('- [ ] a\n- b|').press('Mod-Enter').type('c').md).toBe('- [ ] a\n- b\n  c');
  });
  test('in the middle splits the list into lists of their kind', () => {
    const note = openNote('- [ ] a\n- b|\n- [ ] c').press('Enter', 'Enter').type('x');
    expect(kinds(note.doc)).toEqual(['bulletList', 'paragraph', 'taskList']);
    expect(note.md).toBe('- [ ] a\n- b\n\nx\n\n- [ ] c');
  });
});

describe('Tab and Shift+Tab', () => {
  test('move only the item the caret is in', () => {
    expect(after('- [ ] a\n- b|', 'Tab')).toBe('- [ ] a\n  - b');
    expect(after('- a\n- [ ] b|', 'Tab')).toBe('- a\n  - [ ] b');
    expect(after('- [ ] a\n  - b\n  - c|', 'Tab')).toBe('- [ ] a\n  - b\n    - c');
    expect(after('- [ ] a\n- [ ] b\n  - c|', 'Tab')).toBe('- [ ] a\n- [ ] b\n  - c');
  });
  test('a plain item comes out into a checklist', () => {
    const note = openNote('- [ ] a\n  - b|\n- [ ] c').press('Shift-Tab');
    expect(note.md).toBe('- [ ] a\n- b\n- [ ] c');
    expect(kinds(note.doc)).toEqual(['bulletList']);
    expect(note.caret).toBe('b|');
    expect(kinds(note.press('Tab').doc)).toEqual(['taskList']);
    expect(note.md).toBe('- [ ] a\n  - b\n- [ ] c');
  });
  test('several items at once', () => {
    expect(after('- a\n- [ ] b|\n- c|', 'Tab')).toBe('- a\n  - [ ] b\n  - c');
    expect(after('- a\n  - [ ] b|\n  - c|', 'Shift-Tab')).toBe('- a\n- [ ] b\n- c');
  });
});

describe('Backspace and Delete', () => {
  test('at the start of an item takes its marker away', () => {
    expect(after('- [ ] a\n- |b\n- [ ] c', 'Backspace')).toBe('- [ ] a\n\nb\n\n- [ ] c');
    expect(after('- a\n- [ ] |b', 'Backspace')).toBe('- a\n\nb');
    expect(after('- [ ] a\n  - |b', 'Backspace')).toBe('- [ ] a\n- b');
  });
  test('after a list goes on in its last item, also a nested one', () => {
    expect(after('- a\n- [ ] b\n\n|c', 'Backspace')).toBe('- a\n- [ ] bc');
    expect(after('- a\n  - [ ] b\n\n|c', 'Backspace')).toBe('- a\n  - [ ] bc');
  });
  test('Delete at the end of an item brings the next line up', () => {
    expect(after('- [ ] a|\n- b', 'Delete')).toBe('- [ ] ab');
    expect(after('- a|\n- [ ] b\n- c', 'Delete')).toBe('- ab\n- c');
    expect(after('- [ ] a|\n  - b', 'Delete')).toBe('- [ ] ab');
  });
});

describe('the list buttons', () => {
  const [NUMBERS, BULLETS, BOXES] = ['Mod-Shift-7', 'Mod-Shift-8', 'Mod-Shift-9'];
  test('turn a list of one kind into the other', () => {
    expect(after('- a|\n- b', BOXES)).toBe('- [ ] a\n- [ ] b');
    expect(after('- [ ] a|\n- [ ] b', BULLETS)).toBe('- a\n- b');
    expect(after('- a\n  - b|', BOXES)).toBe('- a\n  - [ ] b');
    expect(after('- a|\n- b', NUMBERS)).toBe('1. a\n2. b');
    expect(after('- a|', BULLETS)).toBe('a');
  });
  test('change the selected items of a mixed one', () => {
    expect(after('- [ ] a\n- b|\n- c', BOXES)).toBe('- [ ] a\n- [ ] b\n- c');
    expect(after('- [ ] a\n- [ ] b|\n- c', BOXES)).toBe('- [ ] a\n- b\n- c');
    expect(after('- [ ] a|\n- b', BULLETS)).toBe('- a\n- b');
    expect(after('- [ ] a\n- b|', NUMBERS)).toBe('1. [ ] a\n2. b');
    expect(after('1. [ ] a\n2. b|', NUMBERS)).toBe('- [ ] a\n- b');
    expect(after('- [ ] a\n- b|', BULLETS)).toBe('- [ ] a\n\nb');
  });
  test('take a tick away with the box only', () => {
    expect(after('- [x] a\n- b|', BOXES)).toBe('- [x] a\n- [ ] b');
  });
  test('make one list with those next to it', () => {
    const note = openNote('- [ ] a\n\nb|\n\n- [ ] c').press(BULLETS);
    expect(note.md).toBe('- [ ] a\n- b\n- [ ] c');
    expect(kinds(note.doc)).toEqual(['bulletList']);
  });
  test('say what the caret is in', () => {
    const on = (md) => ['bulletList', 'orderedList', 'taskList'].filter((name) => isListOn(openNote(md).editor.state, name));
    expect(on('- [ ] a|\n- b')).toEqual(['taskList']);
    expect(on('- [ ] a\n- b|')).toEqual(['bulletList']);
    expect(on('1. [ ] a|')).toEqual(['orderedList', 'taskList']);
    expect(on('- [ ] a\n\nb|')).toEqual([]);
  });
  test('and one press of Undo takes it back', () => {
    for (const key of [BOXES, BULLETS, NUMBERS]) {
      const note = openNote('- [ ] a\n- b|\n\ntext');
      expect(note.press(key, 'Mod-z').md).toBe('- [ ] a\n- b\n\ntext');
    }
  });
});

describe('someone else in the same list', () => {
  const theirs = (note, md) => {
    const before = note.md;
    note.view.dispatch(outsideChange(note.editor.state, note.bridge, before, md, true));
    note.bridge.adopt(note.doc);
    return note;
  };
  test('ticks a box while I type in a plain item', () => {
    const note = theirs(openNote('- [ ] a\n- b|\n- c').type('x'), '- [x] a\n- bx\n- c');
    expect(note.caret).toBe('bx|');
    expect(note.type('y').md).toBe('- [x] a\n- bxy\n- c');
  });
  test('makes a mixed list of the checklist I type in', () => {
    const note = theirs(openNote('- [ ] a|\n- [ ] b').type('x'), '- [ ] ax\n- [ ] b\n- c');
    expect(note.caret).toBe('ax|');
    expect(note.type('y').md).toBe('- [ ] axy\n- [ ] b\n- c');
  });
  test('and carets in one are found again', () => {
    const md = '- [ ] one\n- two\n  1. [x] three';
    const note = openNote(md);
    for (const word of ['one', 'two', 'three']) {
      const at = md.indexOf(word) + 1;
      const pos = note.bridge.offsetToPos(note.doc, at);
      expect(note.doc.textBetween(pos, pos + word.length - 1)).toBe(word.slice(1));
      expect(note.bridge.posToOffset(note.doc, pos)).toBe(at);
    }
  });
});

test('items of both kinds from a web page go in the list', () => {
  const note = openNote('- [ ] a|\n- [ ] b');
  const page = Fragment.fromJSON(note.editor.schema, openNote('- [ ] x\n- y').doc.content.toJSON());
  note.view.dispatch(note.editor.state.tr.replaceSelection(Slice.maxOpen(page)));
  note.doc.check();
  expect(note.md).toBe('- [ ] ax\n- y\n- [ ] b');
});

// Random lists, and random keys in them. Whatever comes out must be a list that is read back as what is on the screen.
const random = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const TABLE = '| a | b |\n| --- | --- |\n| 1 | [ ] |';
const PARTS = ['more text', '```js\nif (a) {\n  b\n}\n```', TABLE, '[\u{1F4CE}plan.pdf](/api/files/plan)', '![a picture](/api/images/1.png)', '> quoted'];
function list(r, depth = 0) {
  const pick = (all) => all[Math.floor(r() * all.length)];
  const numbered = r() < 0.3;
  const boxes = pick([0, 1, 0.5]);
  const mark = pick(['-', '*']);
  const gap = r() < 0.25 ? '\n\n' : '\n';
  const items = Array.from({ length: 1 + Math.floor(r() * 4) }, (_, i) => {
    const lead = numbered ? `${i + 1}. ` : `${mark} `;
    const box = r() < boxes ? pick(['[ ] ', '[x] ']) : '';
    const parts = [pick(['milk', '**bold** text', '[[Another note]]', 'call \u{1F4C5} 2026-01-02', 'two\nlines'])];
    if (gap === '\n\n' && r() < 0.4) parts.push(pick(PARTS));
    if (depth < 2 && r() < 0.35) parts.push(list(r, depth + 1));
    return lead + box + parts.join(gap).replace(/\n(?=.)/g, `\n${' '.repeat(lead.length)}`);
  });
  return items.join(gap);
}
const schema = openNote('').editor.schema;
const read = (md) => new MarkdownBridge({ schema }).load(md);
const plain = (doc) => doc.toJSON();

describe('random lists', () => {
  test('are written back the same', { timeout: 30000 }, () => {
    const r = random(4711);
    for (let i = 0; i < 300; i++) {
      const md = list(r);
      const bridge = new MarkdownBridge({ schema });
      const doc = bridge.load(md);
      expect(kinds(doc).some((k) => k === 'rawBlock'), md).toBe(false);
      const written = doc.content.content.map((n) => bridge.serializeBlock(n)).join('\n\n');
      expect(plain(read(written)), md).toEqual(plain(doc));
      expect(bridge.toMarkdown(doc)).toBe(md);
    }
  });
  test('stay lists that can be read back with any keys in any order', { timeout: 30000 }, () => {
    const KEYS = ['Enter', 'Enter', 'Backspace', 'Delete', 'Tab', 'Tab', 'Shift-Tab', 'Mod-Shift-7', 'Mod-Shift-8', 'Mod-Shift-9', 'Mod-z', 'text', 'move', 'select', 'all'];
    const r = random(99);
    for (let i = 0; i < 60; i++) {
      const note = openNote(`start\n\n${list(r)}\n\nbetween\n\n${list(r)}`);
      const done = [];
      for (let k = 0; k < 12; k++) {
        const { tr, doc } = note.editor.state;
        const at = () => doc.resolve(Math.floor(r() * doc.content.size));
        const key = KEYS[Math.floor(r() * KEYS.length)];
        done.push(key);
        const before = JSON.stringify(plain(doc));
        if (key === 'text') note.type('x');
        else if (key === 'move') note.view.dispatch(tr.setSelection(TextSelection.near(at())));
        else if (key === 'select') note.view.dispatch(tr.setSelection(TextSelection.between(at(), at())));
        else if (key === 'all') note.view.dispatch(tr.setSelection(new AllSelection(doc)));
        else note.key(key);
        const what = `${before}\n${done.join(' ')}`;
        note.doc.check();
        note.doc.descendants((node) => {
          const { name } = node.type;
          const boxes = node.content.content.every((c) => c.type.name === 'taskItem');
          if (name === 'bulletList') expect(boxes, what).toBe(false);
        });
        expect(note.md && note.bridge.plain, what).toBeFalsy();
      }
    }
  });
});

// What is written reads back as what was on the screen.
describe('lists and what is around them', () => {
  const shape = (doc) => JSON.stringify(doc.toJSON()).replace(/"(?:bullet|spread)":[^,}]+,?/g, '');
  const reads = (note) => expect(shape(new MarkdownBridge().load(note.md))).toBe(shape(note.doc));

  test('an empty item right under a line of text is no heading', () => {
    const nested = openNote('- a|').press('Enter', 'Tab');
    expect(nested.md).toBe('- a\n\n  -');
    reads(nested);
    expect(nested.type('b').md).toBe('- a\n  - b');
    const under = openNote('Buy:\n- m|\n- eggs').press('Backspace');
    expect(under.md).toBe('Buy:\n\n-\n- eggs');
    reads(under);
    expect(under.type('tea').md).toBe('Buy:\n- tea\n- eggs');
  });
  test.each(['```\n  x\n  ```', '> x', '- x', '1. x', '| x |\n  | --- |'])('an item whose own line is emptied keeps what is under it: %j', (part) => {
    for (const spread of ['\n', '\n\n']) {
      const note = openNote(`- m|${spread}  ${part}${spread}- b`).press('Backspace');
      expect(kinds(note.doc)).toEqual(['bulletList']);
      reads(note);
    }
  });
  test('a rule in an empty box is no heading', () => {
    const note = openNote('- [ ] |x').type('---');
    expect(kinds(note.doc)).toEqual(['taskList']);
    reads(note.press('Delete'));
  });
  test('a sign typed on the second line of a box stays text', () => {
    const note = openNote('- [ ] a|').press('Shift-Enter').type('- b');
    expect(note.md).toBe('- [ ] a\n  \\- b');
    reads(note);
  });
  test('an empty quote is a quote', () => {
    const note = openNote('a|\n\nb').press('Enter').type('> ');
    expect(note.md).toBe('a\n\n>\n\nb');
    reads(note);
  });
  test('two lists that come together get other signs, for as long as nothing is in between', () => {
    const md = '-   one\n\nx|\n\n-   two\n-   three';
    const note = openNote(md).press('Backspace');
    expect(note.md).toBe('-   one\n\n\n* two\n* three');
    expect(note.type('y').md).toBe(md.replace('x|', 'y'));
    expect(openNote(md).press('Backspace', 'Mod-z').md).toBe(md.replace('|', ''));
  });
  test('also next to a list that stays as typed', () => {
    const raw = '- # head\n- b';
    expect(kinds(openNote(raw).doc)).toEqual(['rawBlock']);
    for (const md of [`${raw}\n\n|x`, `|x\n\n${raw}`, `- y\n\n|x\n\n${raw}`]) {
      const note = openNote(md).type('- ');
      expect(note.md).toContain(raw);
      reads(note);
    }
  });
  test('a block with an indent stays out of a list above it', () => {
    const note = openNote('one|\n\n    code\n\ntwo').press('Mod-Shift-8');
    expect(note.md).toBe('- one\n\n```\ncode\n```\n\ntwo');
    reads(note);
    expect(note.press('Mod-z').md).toBe('one\n\n    code\n\ntwo');
  });
  test('undo gives back two lists that an edit made one', () => {
    const md = 'text\n\n|x\n\n- [X] a\n\n\n- b';
    const note = openNote(md).type('[] ');
    const two = note.md;
    note.key('Mod-z');
    expect(note.md).toBe(md.replace('|', '[] '));
    expect(two).toContain('* [x] a');
  });
  test('text right under a list stays out of it', () => {
    for (const box of ['- [ ]', '- [ ] ']) {
      const note = openNote(`- [ ] a|\n${box}\nfirst\nsecond`);
      expect(kinds(note.doc)).toEqual(['taskList', 'paragraph']);
      expect(note.type('!').md).toBe(`- [ ] a!\n${box}\nfirst\nsecond`);
    }
    const note = openNote('- a\n- b|\ntext').press('Tab');
    expect(note.md).toBe('- a\n  - b\n\ntext');
    reads(note);
    expect(note.press('Shift-Tab').md).toBe('- a\n- b\ntext');
    reads(openNote('- a\n- b\n|text').type('\u3000'));
  });
});
