import { expect, it } from 'vitest';
import { errorText, printed, textOf } from './values.js';

it('writes values as one would in code', () => {
  expect([1, 'a', null, undefined, true, 10n, [1, [2, [3, [4]]]], { a: 'x', 'b-c': { d: {} } }, /a/g].map((v) => textOf(v))).toEqual(['1', "'a'", 'null', 'undefined', 'true', '10n', '[1, [2, [3, [… 1]]]]'.replace('[3, [… 1]]', '[3, [… 1]]'), "{ a: 'x', 'b-c': { d: {} } }", '/a/g']);
  expect(textOf(new Map([['a', 1]]))).toBe("Map(1) {'a': 1}");
  expect(textOf(new Set([1]))).toBe('Set(1) {1}');
  expect(textOf(function add() {})).toBe('function add');
  expect(textOf(new Date('nonsense'))).toBe('Invalid Date');
  expect(textOf(new (class Book { title = 'x'; })())).toBe("Book { title: 'x' }");
});
it('comes to an end', () => {
  const round = { name: 'a' };
  round.self = round;
  expect(textOf(round)).toBe("{ name: 'a', self: (itself) }");
  expect(textOf(Array.from({ length: 500 }, (_, i) => i))).toMatch(/19, …\]$/);
  expect(textOf('x'.repeat(5000)).length).toBeLessThan(310);
  expect(printed([round]).text).toMatch(/itself/);
  expect(textOf({ get bad() { throw new Error('no'); } })).toBe('(no)');
});
it('says what an error says', () => {
  expect(errorText(new TypeError('x is not a function'))).toBe('TypeError: x is not a function');
  expect(errorText(new Error('Mine'))).toBe('Mine');
  expect(errorText(new Error(''))).toBe('Error');
});
it('puts together what console.log() was given', () => {
  expect(printed(['glasses', 7, { a: 1 }])).toEqual({ text: 'glasses 7 { a: 1 }' });
  expect(printed(['%s is %d, %c100%%', 'a', 2.7, 'color: red', 'x']).text).toBe('a is 2, 100% x');
  expect(printed([]).text).toBe('');
  const { text, more } = printed([{ title: 'A long title of a book', pages: [1, 2, 3], author: 'Somebody with a name' }]);
  expect(text).not.toContain('\n');
  expect(more).toContain('\n  "title": "A long title of a book"');
});
