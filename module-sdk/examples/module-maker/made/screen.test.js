// @vitest-environment jsdom
// The parts on the page, with texts, sums and data that nobody thought of.
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('notes-sdk', () => ({ notes: {}, context: () => ({}), connect: async () => ({}), block: {}, storage: {}, bar: {}, ui: {} }));
const { begin, canChange, data } = await import('./data.js');
const { makeScreen } = await import('./screen.js');
const { WORDS } = await import('./words.js');
const { speak } = await import('notes-kit');

const FIELDS = {
  glasses: { kind: 'number', start: 3 }, draft: { kind: 'text', start: '' }, size: { kind: 'text', start: '' },
  books: { kind: 'records', fields: { title: { kind: 'text' }, done: { kind: 'yesno' } }, start: [{ id: 'a', title: 'Momo' }] },
};
const part = (type, name, props = {}, parts) => ({ type, name, props, ...(parts && { parts }) });
/** A screen with these parts: { el, text(name), views, update() }. */
function screen(...parts) {
  const views = new Map();
  const world = {
    data, canChange, file: (path) => path, listens: () => false, press: vi.fn(), edited: vi.fn(), open: vi.fn(), set: new Map(),
    changed: (name) => world.set.get(name),
    made: (name, one) => views.set(name, one.view),
  };
  const it = makeScreen(parts, world);
  document.body.replaceChildren(it.el);
  return { ...it, world, views, text: (name) => views.get(name).el.textContent };
}
/** The things of a list, without those on their way out. */
const rowsOf = (el) => [...el.querySelectorAll('.item')].filter((row) => !row.inert);
beforeEach(() => begin(FIELDS));

describe('a screen', () => {
  it('goes on when a sum in it can not be worked out', () => {
    const { text, views } = screen(
      part('text', 'bad', { text: '{amount(3, "cup")}{glasses.a.b}{first(7)}{round("x", 400)}.' }),
      part('progress', 'odd', { value: 'nonsense(1)', of: '0' }),
      part('text', 'never', { text: 'x', showWhen: 'glasses.a.b' }),
      part('list', 'list', { items: 'glasses', only: 'nonsense(1)', empty: 'None' }),
      part('text', 'good', { text: '{glasses}' }),
    );
    expect([text('good'), text('list'), views.get('never').el.hidden]).toEqual(['3', 'None', true]);
    expect(text('bad')).toMatch(/\.$/);
    expect(views.get('odd').el.outerHTML).not.toMatch(/NaN|undefined|Infinity/);
  });
  it('shows texts as they are, whatever they are', () => {
    for (const words of ['constructor', '__proto__', 'toString', '<b>"x"</b></script>', "it's `$x`", 'مرحبا \u202e', '👨‍👩‍👧', '{{y}}', 'a\n\nb']) {
      const { text, el } = screen(part('text', 'one', { text: words }), part('button', 'two', { text: words }));
      const shown = words === '{{y}}' ? '{y}' : words;
      expect([text('two'), el.querySelector('b, script')], words).toEqual([shown, null]);
    }
  });
  it('translates words, and not the names of things', async () => {
    await speak('ja', { ja: { Today: '今日', Big: '大' } });
    const { views, text } = screen(part('choice', 'size', { data: 'size', options: ['Big', 'Today'], look: 'chips' }), part('text', 'day', { text: 'Today' }));
    expect([text('size'), text('day')]).toEqual(['大今日', '今日']);
    views.get('size').el.querySelector('input').click();
    expect(data.size).toBe('Big');
    await speak('en');
  });
  it('has no word of its own for what people write on their buttons in another sense', () => {
    for (const all of Object.values(WORDS)) expect(Object.keys(all)).not.toEqual(expect.arrayContaining([expect.stringMatching(/^(?:More|Less|Open|Close|Start|Next|Read)$/)]));
  });
  it('knows what is in a field that does not show', () => {
    const { views } = screen(part('textField', 'name', { value: 'Mei', showWhen: 'glasses > 5' }), part('numberField', 'n', { data: 'glasses', showWhen: 'false' }), part('date', 'day', { showWhen: 'false' }), part('checkbox', 'yes', { showWhen: 'false' }));
    expect(['name', 'n', 'day', 'yes'].map((name) => views.get(name).value)).toEqual(['Mei', 3, '', false]);
    for (const view of views.values()) view.focus?.();
    views.get('name').value = 'Ken';
    expect(views.get('name').value).toBe('Ken');
  });
  it('draws two thousand things, and takes them away, without measuring each', () => {
    const { el, update } = screen(part('list', 'list', { items: 'books', only: 'title != ""', sortBy: 'title' }, [part('checkbox', 'done', { data: 'item.done', label: '{title}' })]));
    const measured = vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get');
    data.books = Array.from({ length: 2000 }, (_, i) => ({ title: `Book ${i}` }));
    update();
    const rows = rowsOf(el);
    expect(rows.length).toBe(2000);
    data.books.splice(0, 1);
    data.books[5].title = 'AAA';
    update();
    // (The rows stay: only the one that is gone goes, and only the one that is called something else now is at another place.)
    expect(rows.filter((row) => row.isConnected && !row.inert).length).toBe(1999);
    expect(rowsOf(el)[0].textContent).toContain('AAA');
    data.books = [];
    update();
    expect(rowsOf(el).length).toBe(0);
    expect(measured.mock.calls.length).toBeLessThan(5);
    measured.mockRestore();
  });
  it('keeps its rows apart when a list has the same text, no ids or nothing in it', () => {
    begin({ ...FIELDS, mixed: { kind: 'list', start: ['a', 'a', '', 0, null, 'constructor'] } });
    const { el, update } = screen(part('list', 'list', { items: 'mixed' }, [part('text', 'one', { text: '[{item}]' })]));
    expect(el.textContent).toBe('[a][a][][0][][constructor]');
    data.mixed.splice(1, 1);
    update();
    expect(rowsOf(el).map((row) => row.textContent).join('')).toBe('[a][][0][][constructor]');
  });
  it('takes what the code sets, as odd as it is', () => {
    const { world, update, text, views } = screen(part('text', 'one', { text: 'x' }), part('progress', 'two', { value: 'glasses', of: '8' }), part('choice', 'three', { options: ['a'] }), part('list', 'four', { items: 'books' }));
    world.set.set('one', { props: { text: 7 } }).set('two', { props: { value: null, of: 'nothing at all (' } }).set('three', { props: { options: null } }).set('four', { props: { items: null, sortBy: {} } });
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    update();
    expect([text('one'), rowsOf(views.get('four').el).length, error.mock.calls.length]).toEqual(['7', 0, 0]);
    error.mockRestore();
  });
});
