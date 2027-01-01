import { describe, expect, test } from 'vitest';
import { Editor } from '@tiptap/core';
import { Fragment, Slice } from '@tiptap/pm/model';
import { splitBlock } from '@tiptap/pm/commands';
import { history, undo } from '@tiptap/pm/history';
import { EditorState, TextSelection } from '@tiptap/pm/state';
import { editorExtensions } from './index';
import { isSafeAddress, linkAt } from './links';
import { openNote } from '../editor.fake';
import { MarkdownBridge } from '../markdown/bridge';

const editor = new Editor({ element: null, content: { type: 'doc', content: [{ type: 'paragraph' }] }, extensions: editorExtensions() });
const { schema } = editor;
const [autolink] = editor.extensionManager.plugins.filter((p) => /autolink/.test(p.key));

// A note with the caret at ^, to type in: \n is Enter.
function open(md) {
  const bridge = new MarkdownBridge({ schema });
  let at = 0;
  const found = bridge.load(md);
  found.descendants((n, pos) => void (n.isText && n.text.includes('^') && (at = pos + n.text.indexOf('^'))));
  const doc = at ? found.replace(at, at + 1, Slice.empty) : found;
  let state = EditorState.create({ doc, plugins: [autolink, history()], selection: TextSelection.create(doc, at || 1) });
  const go = (tr) => (state = state.applyTransaction(tr).state);
  return {
    go,
    type(keys, meta = {}) {
      for (const key of keys) {
        const tr = state.tr;
        if (key === '\n') splitBlock(state, go);
        else go(Object.entries(meta).reduce((t, [k, v]) => t.setMeta(k, v), tr.insertText(key)));
      }
      return this;
    },
    back(n) {
      for (; n; n--) go(state.tr.delete(state.selection.from - 1, state.selection.from));
      return this;
    },
    paste(text) {
      go(state.tr.replaceSelection(new Slice(Fragment.from(schema.text(text)), 0, 0)).setMeta('paste', true).setMeta('uiEvent', 'paste'));
      return this;
    },
    undo() {
      undo(state, go);
      return this;
    },
    get state() {
      return state;
    },
    // Links as [text](address).
    get text() {
      const out = [];
      state.doc.forEach((block) => {
        let s = '';
        block.forEach((n) => (s += n.marks.length ? `[${n.text}](${n.marks[0].attrs.href})` : n.text));
        out.push(s);
      });
      return out.join('\n');
    },
  };
}

describe('an address becomes a link when it is done', () => {
  test.each([
    ['with a space', 'see https://example.com/a ', 'see [https://example.com/a](https://example.com/a) '],
    ['with Enter', 'see https://example.com/a\n', 'see [https://example.com/a](https://example.com/a)\n'],
    ['with a full-width sign', '詳しくはhttps://example.com/a。', '詳しくは[https://example.com/a](https://example.com/a)。'],
    ['with Japanese text', 'https://example.com/aを見る', '[https://example.com/a](https://example.com/a)を見る'],
    ['without the full stop after it', 'see https://example.com/a. ', 'see [https://example.com/a](https://example.com/a). '],
    ['not before', 'see https://example.com/a', 'see https://example.com/a'],
    ['a name only', 'example.com and example.org/a ', '[example.com](https://example.com) and [example.org/a](https://example.org/a) '],
    ['www', 'www.example.com ', '[www.example.com](http://www.example.com) '],
    ['mail', 'me@example.com.sg ', '[me@example.com.sg](mailto:me@example.com.sg) '],
    ['but no file', 'README.md and main.rs and photos.zip\n', 'README.md and main.rs and photos.zip\n'],
  ])('%s', (_name, keys, want) => expect(open('').type(keys).text).toBe(want));
  test('and undo takes the link away again', () => {
    const e = open('').type('https://example.com');
    e.go(e.state.tr.insertText(' ').setTime(Date.now() + 10_000));
    expect(e.text).toBe('[https://example.com](https://example.com) ');
    expect(e.undo().text).toBe('https://example.com');
  });
});

describe('a link that is its own address goes on being one', () => {
  test('as more is typed', () => {
    expect(open('see [https://example.com^](https://example.com) now').type('/cake').text).toBe('see [https://example.com/cake](https://example.com/cake) now');
    expect(open('see [https://example.com^](https://example.com) now').type('。').text).toBe('see [https://example.com](https://example.com)。 now');
    expect(open('see [https://example.com^](https://example.com) now').type(' or').text).toBe('see [https://example.com](https://example.com) or now');
  });
  test('as some is deleted', () => {
    expect(open('see [https://example.com/cake^](https://example.com/cake) now').back(5).text).toBe('see [https://example.com](https://example.com) now');
  });
  test('and one with a name keeps its address', () => {
    expect(open('see [the docs^](https://example.com) now').type('!').text).toBe('see [the docs!](https://example.com) now');
    expect(open('see [the docs^](https://example.com) now').type(' x').text).toBe('see [the docs](https://example.com) x now');
    expect(open('[資料^](https://example.com)').type('、次').text).toBe('[資料](https://example.com)、次');
  });
});

test('pasted text gets its links at once, and files stay files', () => {
  expect(open('').paste('https://example.com/a').text).toBe('[https://example.com/a](https://example.com/a)');
  expect(open('').paste('see example.com, README.md and https://example.org/b。').text).toBe('see [example.com](https://example.com), README.md and [https://example.org/b](https://example.org/b)。');
});

test('typing elsewhere does not bring back a link that was taken out', () => {
  const e = open('see https://example.com now^');
  e.go(e.state.tr.removeMark(0, e.state.doc.content.size, schema.marks.link).setMeta(autolink.spec.key, 'off'));
  expect(e.type(' ok ').text).toBe('see https://example.com now ok ');
});

test('while an input method composes a word nothing changes, and after it the link is there', () => {
  const e = open('').type('https://example.com');
  e.type('に', { composition: 1 });
  expect(e.text).toBe('https://example.comに');
  e.go(e.state.tr.setMeta(autolink.spec.key, 'composed'));
  expect(e.text).toBe('[https://example.com](https://example.com)に');
  // Phones compose every word; the space after it ends it.
  expect(open('').type('https://example.com ', { composition: 1 }).text).toBe('[https://example.com](https://example.com) ');
});

test('no code in an address', () => {
  expect(isSafeAddress('https://example.com')).toBe(true);
  expect(isSafeAddress('/notes/1')).toBe(true);
  expect(isSafeAddress('java\nscript:alert(1)')).toBe(false);
  expect(isSafeAddress(' javascript:alert(1)')).toBe(false);
  expect(isSafeAddress('data:text/html,x')).toBe(false);
});

describe('the link at the caret', () => {
  const at = (note) => linkAt(openNote(note).editor.state);
  const A = { from: 4, to: 7, href: 'https://a.example' };
  test('in it and at both its edges, not beside it', () => {
    expect(['to [on|e](https://a.example) go', 'to [|one](https://a.example) go', 'to [one|](https://a.example) go'].map(at)).toEqual([A, A, A]);
    expect(['t|o [one](https://a.example) go', 'to [one](https://a.example) g|o', '|'].map(at)).toEqual([null, null, null]);
  });
  test('all of it when a part is bold', () => expect(at('to [o**n|e**](https://a.example) go')).toEqual(A));
  test('for a selection only when that is all in it', () => {
    expect(at('to [|on|e](https://a.example) go')).toEqual(A);
    expect(at('to [o|ne](https://a.example) g|o')).toBe(null);
  });
  test('between two that touch: the one that begins where the tapped one does, or else the first', () => {
    const { state } = openNote('to [one](https://a.example)|[two](https://b.example)').editor;
    expect([undefined, 4, 7].map((begin) => linkAt(state, begin))).toEqual([A, A, { from: 7, to: 10, href: 'https://b.example' }]);
  });
});
