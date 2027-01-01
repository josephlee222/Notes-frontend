// @vitest-environment jsdom
// The same sum has to come to the same in a text of the layout (made/expr.js) and as JavaScript (blocks/write/sum.js), with odd values, too.
import { describe, expect, it } from 'vitest';
import { work } from '../made/expr.js';
import { codeFrom } from './generate.js';
import { b, data_, n, project, run, savedAs, txt, under } from './testing.js';

const P = project();
/** What a value block comes to when the button beside the second book is pressed, and the sum's own value in a layout. */
async function both(block, sum, change) {
  const { code, problems } = codeFrom(savedAs(under(b('when_pressed', { PART: 'remove' }), b('log', { VALUE: block }))), { project: P, name: 'main' });
  expect(problems, sum).toEqual([]);
  const world = await run(code);
  const item = world.data.books[1];
  change?.(world.data, item);
  await world.press('remove', item, 1);
  return [world.did.at(-1)[1], sum && work(sum, (name) => (name === 'item' ? item : Object.hasOwn(item, name) ? item[name] : world.data[name])), code];
}
const same = async (sum, change) => {
  const [js, layout] = await both(b('sum', { SUM: sum }), sum, change);
  expect(js, sum).toEqual(layout);
  return js;
};

function dice(seed) {
  let s = seed;
  const next = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
  return { next, of: (list) => list[Math.floor(next() * list.length)] };
}
/** A made-up sum. Numbers are only compared with numbers: which of 5 and "x" is more has no answer. */
function numberOf(d, deep = 0) {
  const one = () => numberOf(d, deep + 1);
  if (deep > 3 || d.next() < 0.3) return d.of(['1', '0', '2.5', '"5"', 'glasses', 'goal', 'week[0]', 'week[9]', 'item.pages', 'pages', 'count(books)', 'week.length', 'length(draft)']);
  return d.of([() => `${one()} ${d.of(['+ 0 +', '-', '*', '/', '%'])} ${one()}`, () => `(${one()})`, () => `-${one()}`, () => `round(${one()}, 1)`, () => `max(${one()}, ${one()})`, () => `(${testOf(d, deep + 1)} ? ${one()} : ${one()})`])();
}
function testOf(d, deep = 0) {
  const is = () => testOf(d, deep + 1);
  if (deep > 3 || d.next() < 0.3) return d.of(['loud', 'item.done', 'true', 'draft = ""', 'draft = nothing', 'glasses != nothing', 'glasses = ""', 'title contains "itch"', 'empty(draft)', 'not week', 'not not goal']);
  return d.of([() => `${numberOf(d, deep + 1)} ${d.of(['=', '!=', '<', '<=', '>', '>='])} ${numberOf(d, deep + 1)}`, () => `(${is()} ${d.of(['and', 'or'])} ${is()})`, () => `not (${is()})`])();
}

describe('a sum comes to the same in the layout and in code', () => {
  it('whatever it is', async () => {
    for (let seed = 1; seed < 300; seed++) {
      const d = dice(seed * 7919);
      const sum = d.next() < 0.5 ? numberOf(d) : testOf(d);
      const [js, layout] = await both(b('sum', { SUM: sum }), sum);
      // (-0 is 0.)
      if (js !== layout) expect(js, sum).toEqual(layout);
    }
  });
  it('by nothing: 0, and not Infinity or no number', async () => {
    const none = (data) => Object.assign(data, { glasses: 0, week: [] });
    expect(await same('5 / glasses', none)).toBe(0);
    expect(await same('5 % glasses', none)).toBe(0);
    expect(await same('sum(week) / week.length', none)).toBe(0);
    for (const OP of ['/', '%']) expect((await both(b('maths', { OP, A: n(5), B: data_('glasses') }), '', none))[0]).toBe(0);
    // What is surely a number stays as short as it was.
    expect((await both(b('maths', { OP: '/', A: data_('glasses'), B: n(2) })))[2]).toContain('console.log(data.glasses / 2);');
  });
  it('with what is not there', async () => {
    expect(await same('week[9] + 1')).toBe(1);
    expect(await same('"at " + week[9]')).toBe('at ');
    expect(await same('first(books).title + "!"', (data) => (data.books = []))).toBe('!');
    expect(await same('"" + nothing')).toBe('');
    expect(await same('draft = nothing', (data) => (data.draft = ''))).toBe(true);
    expect(await same('glasses = nothing', (data) => (data.glasses = 0))).toBe(false);
    expect(await same('glasses = ""', (data) => (data.glasses = 0))).toBe(false);
    expect(await same('not not 2.5')).toBe(true);
  });
  it('a field of what is not there shows nothing in a text', async () => {
    const title = b('field', { FIELD: 'title', THING: b('at', { LIST: data_('books'), N: n(99) }) });
    expect((await both(b('join', { ITEM0: txt('Next: '), ITEM1: title })))[0]).toBe('Next: ');
    expect((await both(b('join', { ITEM0: txt("It's "), ITEM1: title })))[0]).toBe("It's ");
  });
});
