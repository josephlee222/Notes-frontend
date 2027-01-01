import { describe, expect, it } from 'vitest';
import { applyChanges, changesBetween } from './text.js';

const between = (a, b) => {
  const changes = changesBetween(a, b);
  expect(applyChanges(a, changes)).toBe(b);
  return changes;
};

describe('the changes between two texts', () => {
  it('are as small as can be', () => {
    expect(between('abc', 'abc')).toEqual([]);
    expect(between('abc', 'abxc')).toEqual([{ from: 2, to: 2, insert: 'x' }]);
    expect(between('a\nb\nc', 'a\nc')).toEqual([{ from: 2, to: 4, insert: '' }]);
    expect(between('aaa', 'aa')).toHaveLength(1);
  });
  it('are several when a name changes in several lines', () => {
    const code = "part('add').hide();\nlet a = 1;\nwhen.pressed('add', () => {});\n";
    expect(between(code, code.replaceAll("'add'", "'addGlass'"))).toEqual([{ from: 9, to: 9, insert: 'Glass' }, { from: 48, to: 48, insert: 'Glass' }]);
  });
  it('find lines that came and went', () => {
    expect(between('1\n2\n3\n4\n5\n6', '1\nX\n3\n4\n6\n7')).toHaveLength(3);
    expect(between('1\n2\n3', '0\n1\n3\n4')).toHaveLength(3);
  });
  it('come out right for any two texts', () => {
    let seed = 7;
    const any = (n) => (seed = (seed * 1103515245 + 12345) % 2147483648) % n;
    const text = () => Array.from({ length: any(9) }, () => 'ab\n😀'.match(/[^]/gu)[any(4)].repeat(1 + any(2))).join('');
    for (let i = 0; i < 3000; i++) between(text(), text());
  });
});
