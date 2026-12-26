import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { moveCard } from '../module-sdk/examples/kanban/lanes.js';
import cases from './merge.cases.json';
import { edits, merge3, mergeNote, rebase, shiftOffset } from './merge';

// The same sequence every run.
const random = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

describe('merge3', () => {
  it.each(cases)('$name', ({ base, mine, theirs, merged }) => expect(merge3(base, mine, theirs)).toBe(merged));

  it('never loses or doubles a typed word', () => {
    const rnd = random(7);
    const pick = (n) => Math.floor(rnd() * n);
    let count = 0;
    const word = (tag) => `${tag}${count++}`;
    const edit = (base, tag) => {
      const lines = base.map((l) => [...l]);
      const typed = [];
      for (let i = pick(4) + 1; i > 0; i--) {
        const kind = rnd();
        if (kind < 0.35 || !lines.length) {
          const line = Array.from({ length: pick(3) + 1 }, () => word(tag));
          lines.splice(pick(lines.length + 1), 0, line);
          typed.push(...line);
        } else if (kind < 0.75) {
          const line = lines[pick(lines.length)];
          typed.push(word(tag));
          line.splice(pick(line.length + 1), 0, typed.at(-1));
        } else if (kind < 0.9) {
          const line = lines[pick(lines.length)];
          line.splice(pick(line.length), 1);
        } else lines.splice(pick(lines.length), 1);
      }
      return [lines, typed.filter((w) => lines.some((l) => l.includes(w)))];
    };
    const text = (lines) => lines.map((l) => l.join(' ')).join('\n');
    for (let i = 0; i < 2000; i++) {
      const base = Array.from({ length: pick(8) }, () => Array.from({ length: pick(7) }, () => word('b')));
      const [mine, a] = edit(base, 'm');
      const [theirs, b] = edit(base, 't');
      const words = merge3(text(base), text(mine), text(theirs)).match(/\w+/g) || [];
      for (const w of [...a, ...b]) expect(words.filter((x) => x === w), JSON.stringify([base, mine, theirs].map(text))).toHaveLength(1);
    }
  });

  it('merges notes of thousands of lines, repeated ones included', () => {
    const long = Array.from({ length: 150_000 }, (_, i) => `line ${i}`); // more than a call takes as arguments
    expect(merge3(long.join('\n'), long.with(1, 'm1').with(-9, 'm2').join('\n'), long.with(5, 't1').with(-3, 't2').join('\n'))).toBe(
      long.with(1, 'm1').with(5, 't1').with(-9, 'm2').with(-3, 't2').join('\n'),
    );
    const base = Array.from({ length: 6000 }, (_, i) => (i % 2 ? `line ${i}` : ''));
    const mine = base.with(1, 'm1').with(5901, 'm2');
    const theirs = base.with(31, 't1').with(5951, 't2');
    expect(merge3(base.join('\n'), mine.join('\n'), theirs.join('\n'))).toBe(mine.with(31, 't1').with(5951, 't2').join('\n'));
  });
});

describe('mergeNote', () => {
  const base = { title: 'Trip', content: 'a' };
  it('takes the title that changed', () => {
    expect(mergeNote(base, { title: 'Trip to Rome', content: 'a' }, { title: 'Trip', content: 'a b' })).toEqual({ title: 'Trip to Rome', content: 'a b' });
    expect(mergeNote(base, { title: 'Trip to Rome', content: 'a' }, { title: 'Holiday', content: 'a' }).title).toBe('Holiday');
  });
});

describe('edits', () => {
  const made = (a, list) => list.reduce((s, [start, end, text]) => s.slice(0, start) + text + s.slice(end), a);

  it.each([
    ['typing in the middle of a line', 'one two', 'one big two', [[4, 4, 'big ']]],
    ['a ticked item that moves to the bottom leaves the ones it passes alone', '- [ ] a\n- [ ] b\n- [ ] c\n', '- [ ] b\n- [ ] c\n- [x] a\n', [[24, 24, '- [x] a\n'], [0, 8, '']]],
    ['a new item in a numbered list changes only the numbers below it', '1. aa\n2. bb\n3. cc', '1. aa\n2. new\n3. bb\n4. cc', [[12, 13, '4'], [6, 7, '3'], [6, 6, '2. new\n']]],
    ['Enter in the middle of an item leaves the second half alone', '1. aa bb\n2. cc', '1. aa\n2. bb\n3. cc', [[9, 10, '3'], [5, 5, '\n2.']]],
    ['and so does joining the two again', 'aa\n\nbb cc\n\ndd', 'aa bb cc\n\ndd', [[2, 4, ' ']]],
    ['two places in one line', 'Bring **the** map', 'Bring ~~the~~ maps', [[17, 17, 's'], [11, 13, '~~'], [6, 8, '~~']]],
    // The bell and the thinking face have the same second half.
    ['one emoji for another', 'a \u{1F514} b', 'a \u{1F914} b', [[2, 4, '\u{1F914}']]],
  ])('%s', (_name, a, b, list) => {
    expect(edits(a, b)).toEqual(list);
    expect(made(a, edits(a, b))).toBe(b);
  });

  it('always give the new text, and never half an emoji', () => {
    const rnd = random(11);
    const pick = (n) => Math.floor(rnd() * n);
    const bits = ['a', 'b', ' ', '\n', 'word ', '- [ ] ', '1. ', '\u{1F514}', '\u{1F914}', '\u{1F515}', '\u65e5\u672c'];
    const text = (n) => Array.from({ length: pick(n) }, () => bits[pick(bits.length)]);
    for (let i = 0; i < 3000; i++) {
      const from = text(30);
      const to = [...from];
      for (let k = pick(4); k >= 0; k--) to.splice(pick(to.length + 1), pick(3), ...text(4));
      const [a, b] = [from.join(''), to.join('')];
      const list = edits(a, b);
      expect(made(a, list)).toBe(b);
      for (const [start, end, put] of list) expect([a.slice(start, end), put].every((s) => s.isWellFormed())).toBe(true);
    }
  });
});

describe('edits of one block by two people at the same moment', () => {
  const code = 'To do\n- Paint\n- Plumb\nDoing\n- Four\nDone\n- Three';
  const both = (mine, theirs) => {
    const docs = [mine, theirs].map((edit) => {
      const doc = new Y.Doc({ guid: 'x' });
      doc.clientID = 1;
      const text = doc.getText();
      text.insert(0, code);
      doc.clientID = edit === mine ? 2 : 3;
      doc.transact(() => {
        for (const [start, end, put] of edits(code, edit(code))) {
          text.delete(start, end - start);
          text.insert(start, put);
        }
      });
      return doc;
    });
    Y.applyUpdate(docs[0], Y.encodeStateAsUpdate(docs[1]));
    Y.applyUpdate(docs[1], Y.encodeStateAsUpdate(docs[0]));
    const [a, b] = docs.map((d) => d.getText().toString());
    expect(a).toBe(b);
    return a.split('\n');
  };
  it('moves two cards', () => {
    const moved = both((c) => moveCard(c, 1, 1, 0), (c) => moveCard(c, 2, 2, 1));
    expect([...moved].sort()).toEqual(code.split('\n').sort());
    expect(moved.indexOf('- Paint')).toBe(moved.indexOf('Doing') + 1);
    expect(moved.at(-1)).toBe('- Plumb');
  });
  it('moves a card and types in another', () => {
    expect(both((c) => moveCard(c, 1, 1, 0), (c) => c.replace('Plumb', 'Plumb the sink'))).toEqual(['To do', '- Plumb the sink', 'Doing', '- Paint', '- Four', 'Done', '- Three']);
  });
  it('keeps a caret at the words it was at', () => {
    const next = moveCard(code, 1, 1, 0);
    const end = (t) => t.indexOf('- Plumb') + 7;
    expect(shiftOffset(code, next, end(code))).toBe(end(next));
    expect(shiftOffset(code, next, code.length)).toBe(next.length);
  });
});

describe('rebase', () => {
  it('makes an edit again on a text that someone else changed meanwhile', () => {
    expect(rebase('one two', 'one two!', 'zero one two')).toBe('zero one two!');
    expect(rebase('a', 'ab', 'a')).toBe('ab');
    expect(rebase('one two', 'one big two', 'one two three')).toBe('one big two three');
    // The space someone else has just typed, and their own way to write a list.
    expect(rebase('- a\n- b', '- ax\n- b', '* a\n* b ')).toBe('* ax\n* b ');
    // A word being composed while they put a paragraph right above it, or a letter right before it.
    expect(rebase('First\n\nかLast', 'First\n\n仮名Last', 'First\n\nHello\n\nかLast')).toBe('First\n\nHello\n\n仮名Last');
    expect(rebase('ab', 'xb', 'QQab')).toBe('QQxb');
    expect(rebase('one two', 'one 2', 'one')).toBe('one2');
    expect(rebase('a😀b', 'a!b', 'a😁b').isWellFormed()).toBe(true);
  });
  it('never loses a line they add, nor breaks an emoji', () => {
    const rnd = random(11);
    const pick = (list) => list[Math.floor(rnd() * list.length)];
    const count = (n) => Math.floor(rnd() * n);
    for (let i = 0; i < 3000; i++) {
      const was = Array.from({ length: 1 + count(5) }, () => pick(['one', '😀 two', '- three', '', 'four 📅']));
      const mine = was.slice();
      const at = count(mine.length);
      mine[at] = pick(['', '😁', 'mine ']) + mine[at].slice(count(3) && mine[at].codePointAt(0) > 0xffff ? 2 : 0);
      const theirs = was.slice();
      theirs.splice(count(theirs.length + 1), 0, 'NEW');
      const now = rebase(was.join('\n'), mine.join('\n'), theirs.join('\n'));
      expect(now).toContain('NEW');
      expect(now.isWellFormed()).toBe(true);
    }
  });
});

it('shiftOffset keeps a caret with its text', () => {
  expect(shiftOffset('one two', 'zero one two', 4)).toBe(9);
  expect(shiftOffset('one two', 'one two three', 4)).toBe(4);
  // Text came in above and below: it stays in its line, and in its word when that line changed too.
  expect(shiftOffset('one\n\ntwo three', 'above\n\none\n\ntwo three\n\nbelow', 8)).toBe('above\n\none\n\ntwo'.length);
  expect(shiftOffset('- [ ] a\n- [ ] milk\n- [ ] c', '- [ ] new\n- [x] a\n- [x] milk\n- [ ] c\n- [ ] d', 18)).toBe('- [ ] new\n- [x] a\n- [x] milk'.length);
  expect(shiftOffset('a\nb\nc', '', 3)).toBe(0);
  // Two changes at once, with the caret between them.
  expect(shiftOffset('one two three', 'ones two trees', 4)).toBe(5);
  // In the middle of what was replaced: as close as there is.
  expect(shiftOffset('one two three', 'one x three', 6)).toBe(5);
});
