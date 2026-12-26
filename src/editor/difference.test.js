import { describe, expect, it } from 'vitest';
import { difference } from './difference';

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
