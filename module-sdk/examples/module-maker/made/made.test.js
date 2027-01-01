import { describe, expect, it } from 'vitest';
import { compile, fillIn, holes, namesIn, renameIn, renameInText, work } from './expr.js';
import * as functions from './functions.js';
import { readBlock, writeBlock } from './blockText.js';
import { mergeData } from './data.js';
import * as kit from './kit.js';
import { mergeLists } from './lists.js';

const values = { glasses: 5, goal: 8, done: false, name: 'Ken', none: null, week: [3, 4, 5], books: [{ title: 'B', pages: 10, done: true }, { title: 'A', pages: 5, done: false }], item: { title: 'Kitchen', tags: ['a', 'b'] }, 杯: 2 };
const get = (name) => values[name];
const is = (source) => work(source, get);

describe('a sum', () => {
  it('knows numbers and their order', () => {
    expect([is('1 + 2 * 3'), is('(1 + 2) * 3'), is('-goal + 10'), is('7 % 4'), is('1 / 0'), is('0.5 + .5')]).toEqual([7, 9, 2, 3, 0, undefined]);
    expect(is('glasses / goal')).toBe(0.625);
    expect(is('杯 * 2')).toBe(4);
  });
  it('compares', () => {
    expect([is('glasses < goal'), is('glasses >= goal'), is('glasses = 5'), is("name == 'Ken'"), is("name != 'Ken'"), is('none = ""'), is("'10' > 9"), is("item.tags contains 'b'")]).toEqual([true, false, true, true, false, true, true, true]);
    expect([is('not done and glasses > 1'), is('done or not week'), is('!done && true'), is("done ? 'yes' : 'no'")]).toEqual([true, false, true, 'no']);
  });
  it('reaches into things, and not out of them', () => {
    expect([is('item.title'), is('week[1]'), is('week.length'), is('item.nothing.more'), is('books[0].pages')]).toEqual(['Kitchen', 4, 3, undefined, 10]);
    expect([is('item.constructor'), is('name.constructor'), is('week.map'), is('item.__proto__')]).toEqual([undefined, undefined, undefined, undefined]);
    expect(compile('constructor()').error).toContain('There is no');
  });
  it('has the functions', () => {
    expect([is('round(2.345, 2)'), is('round(1.005, 2)'), is('sum(books, "pages")'), is('count(where(books, "done", true))'), is('first(sorted(books, "title")).title'), is('if(done, 1, 2)'), is('max(week)'), is('plural(1, "cup", "cups")')]).toEqual([2.35, 1.01, 15, 1, 'A', 2, 5, 'cup']);
  });
  it('looks at each value once, however many stand in a row', () => {
    let looks = 0;
    const count = (value) => () => ++looks && value;
    expect(work(Array(30).fill('a').join(' or '), count('yes'))).toBe('yes');
    expect(work(Array(30).fill('a').join(' and '), count(0))).toBe(0);
    expect(looks).toBe(2);
  });
  it('says what is wrong with it', () => {
    for (const wrong of ['', '1 +', '(1', 'a b', 'foo(1)', '1 @ 2', 'a.', ')']) expect(compile(wrong).error, wrong).not.toBe('');
  });
  it('comes to nothing when it can be read and not worked out', () => {
    expect(work('lower(a) + 1', () => ({ toString: 1, valueOf: 1 }))).toBe(undefined);
  });
  it('fills in texts', () => {
    expect(fillIn('{glasses} of {goal * 2}, {{x}}, {a b}', get)).toBe('5 of 16, {x}, {a b}');
    expect(holes('a {b} {{c}} {d + 1}')).toEqual(['b', 'd + 1']);
  });
  it('can be searched for names, and a name in it changed', () => {
    expect(namesIn('item.price * count(week) + goal and not done')).toEqual(['item', 'week', 'goal', 'done']);
    expect(renameIn('goal + item.goal + goal(1) + "goal" + goals', 'goal', 'aim')).toBe('aim + item.goal + goal(1) + "goal" + goals');
    expect(renameInText('goal {goal} {x + goal}', 'goal', 'aim')).toBe('goal {aim} {x + aim}');
  });
});

describe('the small helpers', () => {
  it('take what is missing for nothing', () => {
    expect([functions.sum(null), functions.count(undefined), functions.round('x'), functions.average([]), functions.first([]), functions.addDays('', 1), functions.daysBetween('x', '2026-01-01'), functions.contains(null, 'a')]).toEqual([0, 0, 0, 0, undefined, '', 0, false]);
    expect(functions.FUNCTIONS.dateText('nonsense')).toBe('nonsense');
  });
  it('end the last days with today, however many', () => {
    for (const many of [1, 7, 2.5, 20_000]) expect(functions.lastDays(many).at(-1), many).toBe(functions.today());
    expect([functions.lastDays().length, functions.lastDays('x')]).toEqual([7, []]);
  });
  it('do their best with a unit and a size that nobody knows', () => {
    expect([functions.amount(3, 'day'), functions.amount(3, 'bottles'), functions.amount(3), is("amount(goal, 'cups')")]).toEqual(['3 days', '3 bottles', '3', '8 cups']);
    expect([functions.weekday('2026-12-30', 'short'), functions.weekday('2026-12-30', 'tiny'), is("weekday('2026-12-30', nothing)")]).toEqual(['Wed', 'Wednesday', 'Wednesday']);
  });
  it('count words in every language', () => {
    expect(functions.words('Two words')).toBe(2);
    expect(functions.words('今日はいい天気です')).toBeGreaterThan(2);
  });
  it('are in the kit as they are here', () => {
    for (const [name, fn] of Object.entries(functions)) expect(kit[name], name).toBe(fn);
  });
});

describe('data of two devices', () => {
  it('goes together, thing by thing', () => {
    const before = { n: 1, week: [1, 2], books: [{ id: 'a', t: 'A' }, { id: 'b', t: 'B' }] };
    const mine = { n: 1, week: [1, 2, 3], books: [{ id: 'a', t: 'A!' }, { id: 'b', t: 'B' }, { id: 'c', t: 'C' }] };
    const theirs = { n: 2, week: [1, 2], books: [{ id: 'a', t: 'A', done: true }, { id: 'd', t: 'D' }] };
    expect(mergeData(mine, theirs, before)).toEqual({ n: 2, week: [1, 2, 3], books: [{ id: 'a', t: 'A!', done: true }, { id: 'c', t: 'C' }, { id: 'd', t: 'D' }] });
  });
  it('keeps the order of whoever moved something', () => {
    const list = (text) => text.split(' ').map((one) => ({ id: one[0], is: one.slice(1) }));
    const merged = (mine, theirs, before = 'a1 b1 c1 d1') => mergeLists(list(mine), list(theirs), list(before)).map(({ id, is }) => id + is).join(' ');
    expect(merged('a2 b1 c1 d1', 'd1 a1 b1 c1'), 'they moved, I edited').toBe('d1 a2 b1 c1');
    expect(merged('d1 a1 b1 c1', 'a2 b1 c1 d1'), 'I moved, they edited').toBe('d1 a2 b1 c1');
    expect(merged('d1 a1 b1 c1', 'b1 a1 c1 d2'), 'both moved').toBe('d2 a1 b1 c1');
    expect(merged('a1 b1 n1 c1 d1', 'd1 a1 b1 c1'), 'they moved, I added').toBe('d1 a1 b1 n1 c1');
    expect(merged('a2 b1 c1 d1 m1', 'x1 a1 b1 c1 y1 z1 d1 n1'), 'they added, I edited and added').toBe('x1 a2 b1 c1 y1 z1 d1 m1 n1');
    expect(merged('a2 b1 c1 d1', 'd1 a1 c1'), 'they moved and took away, I edited').toBe('d1 a2 c1');
    expect(merged('a1 d1', 'd1 c2 b1 a1'), 'they moved and edited, I took away').toBe('d1 a1');
    // Lists of texts: the same one twice is two.
    expect(mergeLists(['a', 'b', 'b', 'c'], ['c', 'a', 'b'], ['a', 'b', 'c'])).toEqual(['c', 'a', 'b', 'b']);
  });
});

describe('data in a block', () => {
  const fields = { goal: { kind: 'number' }, title: { kind: 'text' }, done: { kind: 'yesno' }, week: { kind: 'list' } };
  it('is a line for each', () => {
    const text = writeBlock('# mine\ngoal: 3\n', { goal: 8, title: ' two\nlines', done: true, week: [1, 2] }, fields);
    expect(text).toBe('# mine\ngoal: 8\ntitle: " two\\nlines"\ndone: yes\nweek: [1,2]');
    expect(readBlock(text, fields)).toEqual({ goal: 8, title: ' two\nlines', done: true, week: [1, 2] });
  });
  it('is read as people write it', () => {
    expect(readBlock('goal: lots\ndone: no\nweek: a, b\nother: 1', fields)).toEqual({ goal: 0, done: false, week: ['a', 'b'] });
  });
});
