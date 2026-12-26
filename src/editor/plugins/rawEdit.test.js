import { describe, expect, test } from 'vitest';
import { NodeSelection } from '@tiptap/pm/state';
import { openNote } from '../editor.fake';
import { outsideChange } from '../outsideChange';
import { closeRaw, openedRaw, RawEdit, saveRaw } from './rawEdit';

// A note with its first raw piece open in the window.
function open(md) {
  const note = openNote(md, [RawEdit]);
  const found = [];
  note.doc.descendants((n, pos) => {
    if (/^raw/.test(n.type.name)) found.push(pos);
  });
  note.view.dispatch(note.editor.state.tr.setSelection(NodeSelection.create(note.doc, found[0])));
  expect(note.key('Enter')).toBe(true);
  return Object.assign(note, {
    save(draft) {
      const tr = saveRaw(note.editor.state, note.bridge, draft);
      note.view.dispatch(closeRaw(tr || note.editor.state.tr, note.view));
      note.doc.check();
      expect(openedRaw(note.editor.state)).toBe(null);
      return note;
    },
    theirs(now) {
      note.view.dispatch(outsideChange(note.editor.state, note.bridge, note.md, now, true));
      note.bridge.adopt(note.doc);
      return note;
    },
  });
}
const kinds = (note) => note.doc.content.content.map((n) => n.type.name);
const HTML = '<details>secret</details>';

describe('a raw block that was changed to ordinary Markdown', () => {
  test('becomes what it says, with the caret after it', () => {
    const note = open(`above\n\n${HTML}\n\nbelow`).save('# Title\n\n- [ ] a\n- b');
    expect(kinds(note)).toEqual(['paragraph', 'heading', 'bulletList', 'paragraph']);
    expect(note.md).toBe('above\n\n# Title\n\n- [ ] a\n- b\n\nbelow');
    expect(note.type('!').md).toBe('above\n\n# Title\n\n- [ ] a\n- b!\n\nbelow');
  });
  test('is one step to undo', () => {
    const note = open(`above|\n\n${HTML}`).save('one\n\ntwo');
    expect(note.md).toBe('above\n\none\n\ntwo');
    expect(note.press('Mod-z').md).toBe(`above\n\n${HTML}`);
    expect(note.press('Mod-Shift-z').md).toBe('above\n\none\n\ntwo');
  });
  test('and stays raw when it has no form', () => {
    const note = open(`${HTML}\n\nbelow`).save('<div>\nother\n</div>');
    expect(kinds(note)).toEqual(['rawBlock', 'paragraph']);
    expect(note.md).toBe('<div>\nother\n</div>\n\nbelow');
    expect(note.caret).toBe('|below');
  });
  test('some of it can stay raw', () => {
    const note = open(HTML).save(`text\n\n${HTML}`);
    expect(kinds(note)).toEqual(['paragraph', 'rawBlock', 'paragraph']);
    expect(note.md).toBe(`text\n\n${HTML}`);
    expect(note.type('on').md).toBe(`text\n\n${HTML}\n\non`);
  });
  test('emptied, it disappears', () => {
    const note = open(`above\n\n${HTML}\n\nbelow`).save('  \n');
    expect(note.md).toBe('above\n\nbelow');
    expect(note.caret).toBe('above|');
    expect(open(HTML).save('').doc.toString()).toBe('doc(paragraph)');
  });
  test('closed without a change, nothing happens', () => {
    const note = open(`above\n\n${HTML}`);
    expect(saveRaw(note.editor.state, note.bridge, HTML)).toBe(null);
  });
  test.each([
    ['settings of a note', '---\ntitle: a\n---', '\n\nbelow', '\n\n!below'],
    ['with nothing below it', HTML, '', '\n\n!'],
    ['in a line', 'x <kbd>', 'K', '!K'],
  ])('and a letter typed next goes after it: %s', (_name, raw, rest, typed) => {
    const note = open(raw + rest).save(raw.replace('x ', ''));
    expect(note.md).toBe(raw + rest);
    expect(note.type('!').md).toBe(raw + typed);
  });
  test('is read as a part of the note', () => {
    const rest = '[1]: https://example.com\n[^1]: a word';
    const note = open(`above\n\n${HTML}\n\n${rest}`);
    note.save('see [this][1] too[^1]');
    expect(note.md).toBe(`above\n\nsee [this][1] too[^1]\n\n${rest}`);
    // An open code block takes the rest in: then it is read by itself.
    expect(open(`${HTML}\n\n${rest}`).save('```\ncode').doc.firstChild.textContent).toBe('code');
  });
  test('settings of a note are only at its start', () => {
    expect(kinds(open(`above\n\n${HTML}`).save('---\n\ntitle')).slice(1)).toEqual(['horizontalRule', 'paragraph']);
  });
});

describe('while someone else types', () => {
  test('above it', () => {
    const note = open(`above\n\n${HTML}`).theirs(`above it\n\nmore\n\n${HTML}`).save('mine');
    expect(note.md).toBe('above it\n\nmore\n\nmine');
  });
  test('in the same block, both changes stay', () => {
    const note = open(`above\n\n${HTML}`).theirs('above\n\n<details>big secret</details>');
    expect(note.save(HTML.replace('</', '!</')).md).toBe('above\n\n<details>big secret!</details>');
  });
  test('and it is gone, what I wrote comes back', () => {
    const note = open(`above\n\n${HTML}\n\nbelow`).theirs('above\n\nbelow');
    expect(note.save('mine').md).toMatch(/^above\n\n(?:mine\n\nbelow|below\n\nmine)$/);
  });
});

describe('a raw piece in a line', () => {
  test('becomes what it says, in the same line', () => {
    const note = open('press **<kbd>K** now').save('*the* key');
    expect(note.md).toBe('press **_the_ keyK** now');
    expect(note.type('!').caret).toBe('press the key!|K now');
  });
  test('stays raw when it has no form, and goes when it is emptied', () => {
    expect(open('press <kbd>K').save('<b>').md).toBe('press <b>K');
    expect(open('press <kbd>K').save('').md).toBe('press K');
  });
  test('is never a block', () => {
    expect(open('x<br class="a">').save('# y').md).toBe('x# y');
    expect(open('a <kbd>K').save('one\n\ntwo').doc.childCount).toBe(1);
  });
});
