import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { moveCard } from '../../module-sdk/examples/kanban/lanes.js';
import { applyDiff, difference, differences, rebase, shift } from './difference';

const apply = (was, [from, to, text]) => was.slice(0, from) + text + was.slice(to);

describe('difference', () => {
  it('finds the smallest change', () => {
    expect(difference('- a\n- b\n- c', '- a\n- c')).toEqual([6, 10, '']);
    expect(difference('abc', 'abc')).toEqual([3, 3, '']);
    expect(difference('', 'abc')).toEqual([0, 0, 'abc']);
    expect(difference('- [ ] x', '- [x] x')).toEqual([3, 4, 'x']);
  });
  it('never cuts an emoji in half', () => {
    for (const [a, b] of [['a 📅 b', 'a 📎 b'], ['📅', '📎'], ['📅📅', '📅'], ['x📅', 'x'], ['😀a', '😀😀a'], ['🐀', '𝐀']]) {
      const d = difference(a, b);
      expect(apply(a, d)).toBe(b);
      expect(d[2].isWellFormed()).toBe(true);
      expect(a.slice(d[0], d[1]).isWellFormed()).toBe(true);
    }
  });
  it('always gives the new text', () => {
    let seed = 7;
    const rnd = (n) => (seed = (seed * 16807) % 2147483647) % n;
    const text = () => Array.from({ length: rnd(8) }, () => ['a', 'b', '\n', '📅', '📎', '語'][rnd(6)]).join('');
    for (let i = 0; i < 2000; i++) {
      const [a, b] = [text(), text()];
      const d = difference(a, b);
      expect(apply(a, d)).toBe(b);
      expect(d[2].isWellFormed() && a.slice(d[0], d[1]).isWellFormed()).toBe(true);
    }
  });
});

describe('differences', () => {
  const all = (was, steps) => steps.reduceRight(apply, was);
  const code = 'To do\n- Paint\n- Plumb\nDoing\n- Four\nDone\n- Three';

  it('is one small step for typing, and two for a line that moved', () => {
    expect(differences('a\nb', 'a\nb')).toEqual([]);
    expect(differences('a\nbc\nd', 'a\nbxc\nd')).toEqual([[3, 3, 'x']]);
    expect(differences(code, moveCard(code, 1, 1, 0))).toEqual([[6, 14, ''], [28, 28, '- Paint\n']]);
    expect(differences('\na', 'b\n\na')).toEqual([[0, 0, 'b\n']]);
  });
  it('always gives the new text, in order and with whole characters', () => {
    let seed = 11;
    const rnd = (n) => (seed = (seed * 16807) % 2147483647) % n;
    const text = () => Array.from({ length: rnd(14) }, () => ['a', 'b', '\n', '\n', '📅', '📎'][rnd(6)]).join('');
    for (let i = 0; i < 5000; i++) {
      const [a, b] = [text(), text()];
      const steps = differences(a, b);
      expect(all(a, steps)).toBe(b);
      steps.forEach(([from, to, put], k) => {
        expect(from >= (steps[k - 1]?.[1] ?? 0) && to >= from).toBe(true);
        expect(put.isWellFormed() && a.slice(from, to).isWellFormed()).toBe(true);
      });
    }
  });
  it('gives up on small steps when there is too much to compare', () => {
    const [a, b] = ['x', 'y'].map((c) => Array.from({ length: 1500 }, (_, i) => c + i).join('\n'));
    expect(differences(a, b)).toEqual([difference(a, b)]);
  });
  it('keeps a caret at the words it was at', () => {
    const next = moveCard(code, 1, 1, 0);
    const steps = differences(code, next);
    const end = (t) => t.indexOf('- Plumb') + 7;
    expect(shift(steps, end(code))).toBe(end(next));
    expect(shift(steps, 0)).toBe(0);
    expect(shift(steps, code.length)).toBe(next.length);
    expect(shift([[2, 6, 'x']], 5)).toBe(3);
  });
  it('lets two people change one block at the same moment', () => {
    const both = (mine, theirs) => {
      const [a, b] = [new Y.Doc(), new Y.Doc()];
      a.getText().insert(0, code);
      Y.applyUpdate(b, Y.encodeStateAsUpdate(a));
      for (const [doc, edit] of [[a, mine], [b, theirs]]) doc.transact(() => applyDiff(doc.getText(), code, edit(code)));
      Y.applyUpdate(a, Y.encodeStateAsUpdate(b));
      Y.applyUpdate(b, Y.encodeStateAsUpdate(a));
      expect(a.getText().toString()).toBe(b.getText().toString());
      return a.getText().toString().split('\n');
    };
    const moved = both((c) => moveCard(c, 1, 1, 0), (c) => moveCard(c, 2, 2, 1));
    expect([...moved].sort()).toEqual(code.split('\n').sort());
    expect(moved.indexOf('- Paint')).toBe(moved.indexOf('Doing') + 1);
    expect(moved.at(-1)).toBe('- Plumb');
    expect(both((c) => moveCard(c, 1, 1, 0), (c) => c.replace('Plumb', 'Plumb the sink'))).toEqual(['To do', '- Plumb the sink', 'Doing', '- Paint', '- Four', 'Done', '- Three']);
  });
  it('makes an edit again on a text that someone else changed meanwhile', () => {
    expect(rebase('one two', 'one two!', 'zero one two')).toBe('zero one two!');
    expect(rebase('a', 'ab', 'a')).toBe('ab');
    // A word being composed while they put a paragraph right above it, or a letter right before it.
    expect(rebase('First\n\nかLast', 'First\n\n仮名Last', 'First\n\nHello\n\nかLast')).toBe('First\n\nHello\n\n仮名Last');
    expect(rebase('ab', 'xb', 'QQab')).toBe('QQxb');
    expect(rebase('one two', 'one 2', 'one')).toBe('one2');
    expect(rebase('a😀b', 'a!b', 'a😁b').isWellFormed()).toBe(true);
  });
  it('never loses a line they add, nor breaks an emoji', () => {
    let x = 11;
    const rnd = (n) => (x = (x * 16807) % 2147483647) % n;
    const pick = (list) => list[rnd(list.length)];
    for (let i = 0; i < 3000; i++) {
      const was = Array.from({ length: 1 + rnd(5) }, () => pick(['one', '😀 two', '- three', '', 'four 📅']));
      const mine = was.slice();
      const at = rnd(mine.length);
      mine[at] = pick(['', '😁', 'mine ']) + mine[at].slice(rnd(3) && mine[at].codePointAt(0) > 0xffff ? 2 : 0);
      const theirs = was.slice();
      theirs.splice(rnd(theirs.length + 1), 0, 'NEW');
      const now = rebase(was.join('\n'), mine.join('\n'), theirs.join('\n'));
      expect(now).toContain('NEW');
      expect(now.isWellFormed()).toBe(true);
    }
  });
});
