import { describe, expect, it } from 'vitest';
import cases from './merge.cases.json';
import { merge3, mergeNote, shiftOffset } from './merge';

describe('merge3', () => {
  it.each(cases)('$name', ({ base, mine, theirs, merged }) => expect(merge3(base, mine, theirs)).toBe(merged));

  // The same sequence every run.
  const random = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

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

it('shiftOffset keeps a caret with its text', () => {
  expect(shiftOffset('one two', 'zero one two', 4)).toBe(9);
  expect(shiftOffset('one two', 'one two three', 4)).toBe(4);
  // Text came in above and below: it stays in its line, and in its word when that line changed too.
  expect(shiftOffset('one\n\ntwo three', 'above\n\none\n\ntwo three\n\nbelow', 8)).toBe('above\n\none\n\ntwo'.length);
  expect(shiftOffset('- [ ] a\n- [ ] milk\n- [ ] c', '- [ ] new\n- [x] a\n- [x] milk\n- [ ] c\n- [ ] d', 18)).toBe('- [ ] new\n- [x] a\n- [x] milk'.length);
  expect(shiftOffset('a\nb\nc', '', 3)).toBe(0);
});
