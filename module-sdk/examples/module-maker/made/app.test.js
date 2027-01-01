// @vitest-environment jsdom
// What code hears of parts that can do more than be pressed and filled in, and what it can tell them. With made-up parts that only keep what was asked of them.
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const wait = (ms = 30) => new Promise((done) => setTimeout(done, ms));
const part = (type, name, props = {}, parts) => ({ type, name, props, ...(parts && { parts }) });

/** A module with these parts runs: code(kit, log) is what it does. early: something that happens while the screen is drawn for the first time. */
async function run(parts, code = () => {}, { early } = {}) {
  vi.resetModules();
  const nothing = () => () => {};
  vi.doMock('notes-sdk', () => ({ notes: { onChange: nothing }, context: () => ({}), connect: async () => ({ slot: 'page', language: 'en', granted: [], context: {} }), fitHeight: () => {}, onContext: nothing, onTheme: nothing, theme: () => null, block: {}, storage: {}, bar: { here: false, cover: nothing }, ui: {} }));
  const kit = await import('./kit.js');
  const { PARTS } = await import('./parts/index.js');
  const log = [];
  const made = new Map();
  const keep = (does) => (p) => {
    made.set(p.name, p);
    if (early?.[p.name]) p.happened(...early[p.name]);
    const el = document.createElement('div');
    return { el, does: does?.(p), update: () => p.parts.length && p.children(el) };
  };
  PARTS.clock = { make: keep((p) => Object.fromEntries(['start', 'pause', 'reset'].map((what) => [what, () => log.push(`${p.name} ${what}`)]))) };
  PARTS.boxes = { make: keep((p) => ({ open: (name) => log.push(`${p.name} open ${name}`) })) };
  PARTS.box = { make: keep() };
  code(kit, log);
  const data = { books: { kind: 'records', keep: 'open', start: [{ id: 'a', title: 'Momo' }], fields: { title: { kind: 'text' }, cover: { kind: 'text' } } } };
  await kit.start({ title: 'Run', data, words: {}, screens: { main: { title: '', parts, bar: [] }, other: { title: '', parts: [part('clock', 'far', { data: 'given.cover' })], bar: [] } }, places: { page: ['main', 'other'] } }, 'page');
  await wait();
  return { kit, log, made };
}

beforeEach(() => {
  document.body.replaceChildren();
  Object.defineProperty(document, 'scrollingElement', { value: document.documentElement, configurable: true }); // (jsdom has none)
});
afterEach(() => vi.restoreAllMocks());

it('code hears when a time is up and when a card is moved, in a list with the thing it is about', async () => {
  const { made, log } = await run([part('clock', 'rest'), part('list', 'list', { items: 'books' }, [part('clock', 'each')])], ({ when }, out) => {
    when.done('rest', (...given) => out.push(given));
    when.done('each', (item, index) => out.push([item.title, index]));
    when.moved('rest', (item, column, before) => out.push([item, column, before]));
  });
  made.get('rest').happened('done');
  made.get('each').happened('done');
  made.get('rest').happened('moved', { id: 'a' }, 'Done', 'To do');
  expect(log).toEqual([[undefined, undefined], ['Momo', 0], [{ id: 'a' }, 'Done', 'To do']]);
});
it('what happened before the module was there is told after it opened', async () => {
  const { log } = await run([part('clock', 'rest')], ({ when }, out) => {
    when.done('rest', () => out.push('done'));
    when.opens(() => out.push('opens'));
  }, { early: { rest: ['done'] } });
  expect(log).toEqual(['opens', 'done']);
});
it('a part writes into what its screen was opened with, and the code for it finds that too, after the screen was left', async () => {
  const { kit, made, log } = await run([part('text', 'one', { text: 'x' })], ({ given, when }, out) => {
    when.edited('far', (value) => out.push([value, given().title]));
    when.done('far', () => out.push(['done', given().title]));
  });
  kit.data.books.push({ title: 'Emma' });
  const [momo, emma] = kit.data.books;
  kit.go('other', momo);
  const late = made.get('far');
  kit.back();
  late.write('a.png');
  kit.go('other', emma);
  late.write('b.png');
  late.happened('done');
  made.get('far').write('e.png');
  expect([momo.cover, emma.cover, late.read(), kit.given().title]).toEqual(['b.png', 'e.png', 'b.png', 'Emma']);
  expect(log).toEqual([['a.png', 'Momo'], ['b.png', 'Momo'], ['done', 'Momo'], ['e.png', 'Emma']]);
});
it('code starts a timer and opens a tab, also before they are there', async () => {
  const { kit, log } = await run([part('clock', 'rest'), part('boxes', 'boxes', {}, [part('box', 'first'), part('box', 'second')])], ({ part: get }) => {
    get('rest').start();
  });
  kit.part('rest').pause();
  kit.part('rest').reset();
  kit.part('second').open();
  expect(log).toEqual(['rest start', 'rest pause', 'rest reset', 'boxes open second']);
});
it('a part that can not do that says so, and one that is not on the screen does nothing', async () => {
  const warned = vi.spyOn(console, 'warn').mockImplementation(() => {});
  const { kit, log } = await run([part('button', 'add', { text: 'Add' }), part('clock', 'rest'), part('boxes', 'boxes', {}, [part('box', 'first')])]);
  expect(() => kit.part('add').start()).toThrow('"add" isn\'t a timer, so start() does nothing');
  expect(() => kit.part('rest').open()).toThrow('"rest" isn\'t a tab, so open() does nothing');
  expect(() => kit.part('first').reset()).toThrow('isn\'t a timer');
  expect(() => kit.part('gone').start()).toThrow('There is no part called "gone"');
  kit.part('far').start();
  expect(warned.mock.calls).toEqual([['"far" isn\'t on the screen that shows, so start() does nothing']]);
  kit.go('other');
  kit.part('far').start();
  expect(log).toEqual(['far start']);
});
