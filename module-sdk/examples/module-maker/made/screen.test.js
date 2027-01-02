// @vitest-environment jsdom
// The parts on the page, with texts, sums and data that nobody thought of.
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('notes-sdk', () => ({ notes: {}, context: () => ({}), connect: async () => ({}), block: {}, storage: {}, bar: {}, ui: {} }));
const { begin, canChange, data } = await import('./data.js');
const { makeScreen } = await import('./screen.js');
const { now } = await import('./now.js');
const { WORDS } = await import('./words.js');
const { WORDS: MORE } = await import('./parts/moreWords.js');
const { PARTS } = await import('./parts/index.js');
const { speak } = await import('notes-kit');

const FIELDS = {
  glasses: { kind: 'number', start: 3 }, draft: { kind: 'text', start: '' }, size: { kind: 'text', start: '' },
  books: { kind: 'records', fields: { title: { kind: 'text' }, done: { kind: 'yesno' } }, start: [{ id: 'a', title: 'Momo' }] },
};
const part = (type, name, props = {}, parts) => ({ type, name, props, ...(parts && { parts }) });
/** A screen with these parts: { el, text(name), views, update() }. The last may be { around: what else the world of the parts has }. */
function screen(...parts) {
  const views = new Map();
  const { around = {} } = parts.at(-1).type ? {} : parts.pop();
  const world = {
    data, canChange, file: (path) => path, listens: () => false, press: vi.fn(), edited: vi.fn(), happened: vi.fn(), open: vi.fn(), set: new Map(),
    changed: (name) => world.set.get(name),
    made: (name, one) => views.set(name, one.view),
    ...around,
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
    await speak('ja', { ja: { Today: '今日', Large: '大' } });
    const { views, text } = screen(part('choice', 'size', { data: 'size', options: ['Large', 'Today'], look: 'chips' }), part('text', 'day', { text: 'Today' }));
    expect([text('size'), text('day')]).toEqual(['大今日', '今日']);
    views.get('size').el.querySelector('input').click();
    expect(data.size).toBe('Large');
    await speak('en');
  });
  it('has no word of its own for what people write on their buttons in another sense', () => {
    for (const all of [...Object.values(WORDS), ...Object.values(MORE)]) expect(Object.keys(all)).not.toEqual(expect.arrayContaining([expect.stringMatching(/^(?:More|Less|Open|Close|Start|Next|Read)$/)]));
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
  it('says that nothing is there as the one thing in the list, as a list without any is a mistake to screen readers', () => {
    begin({ ...FIELDS, none: { kind: 'list', start: [] } });
    const { el } = screen(part('list', 'list', { items: 'none', empty: 'No variables' }, [part('text', 'one', { text: '{item}' })]));
    expect([...el.querySelectorAll('[role=list] > [role=listitem]')].map((one) => one.textContent)).toEqual(['No variables']);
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
describe('what a part gets to work with', () => {
  /** A part that only keeps what it was given. It draws those of its parts that `picked` says. */
  const got = new Map();
  let picked = (parts) => parts;
  beforeEach(() => {
    got.clear();
    picked = (parts) => parts;
    PARTS.probe = {
      make(p) {
        const el = document.createElement('section');
        got.set(p.name, p);
        return { el, update: () => void (p.parts.length && p.children(el, undefined, picked(p.parts))) };
      },
    };
    return () => delete PARTS.probe;
  });
  const names = (el) => [...el.children].map((one) => one.textContent);

  it('writes what is still on its way without the code for it', () => {
    const { world } = screen(part('probe', 'one', { data: 'glasses' }), part('probe', 'free'));
    got.get('one').write(5, { quiet: true });
    got.get('free').write(1, { quiet: true });
    expect([data.glasses, world.edited.mock.calls.length]).toEqual([5, 0]);
    got.get('one').write(6);
    got.get('free').write(2);
    expect([data.glasses, world.edited.mock.calls.map(([one, value]) => [one.name, value])]).toEqual([6, [['one', 6], ['free', 2]]]);
  });
  it('tells what happened, with the thing it is about', () => {
    const { world } = screen(part('list', 'list', { items: 'books' }, [part('probe', 'timer')]));
    got.get('timer').happened('moved', 'Done', 'To do');
    const [[one, ...rest]] = world.happened.mock.calls;
    expect([one.name, ...rest]).toEqual(['timer', 'moved', ['Done', 'To do'], { item: data.books[0], index: 0 }]);
  });
  it('knows what can be changed: data, a thing in a list or what was given, also in a sum', () => {
    begin({ ...FIELDS, books: { ...FIELDS.books, start: [{ id: 'a', title: 'Momo' }, { id: 'b', title: 'Kitchen', isTheirs: true }] } });
    screen(part('probe', 'one', { data: 'goal' }), part('list', 'list', { items: 'books' }, [part('probe', 'each', { data: 'item.title' })]), { around: { canChange: (what) => what !== 'goal' && !what.isTheirs } });
    const [one, each] = [got.get('one'), got.get('each')]; // (the second is the last one that was made: Kitchen)
    expect(['glasses', 'goal', "where(goal, 'done', true)", ' goal ', '', undefined, '1 + 2'].map(one.canChange)).toEqual([true, false, false, false, true, true, true]);
    expect([one.locked, each.locked, each.canChange('title'), each.canChange('item'), each.canChange('glasses')]).toEqual([true, true, false, false, true]);
    now.given = { title: 'x', isTheirs: true };
    expect(one.canChange('given.title')).toBe(false);
    now.given = undefined;
  });
  it('draws only those of its parts that it wants, and knows which are away', () => {
    picked = (parts) => parts.filter((one) => one.name === 'b');
    const { el, world, update, views } = screen(part('probe', 'pages', {}, [part('text', 'a', { text: 'A' }), part('text', 'b', { text: 'B' }), part('text', 'c', { text: 'C', showWhen: 'glasses > 5' })]));
    expect([names(el.firstElementChild), [...views.keys()]]).toEqual([['B'], ['pages', 'b']]);
    const p = got.get('pages');
    const away = () => p.parts.map((one) => p.isHidden(one));
    expect(away()).toEqual([false, false, true]);
    data.glasses = 6;
    world.set.set('a', { hidden: true }).set('b', { hidden: false });
    expect(away()).toEqual([true, false, false]);
    picked = (parts) => parts.filter((one) => one.name === 'c');
    update();
    expect(names(el.firstElementChild)).toEqual(['C']);
    expect(el.firstElementChild.dataset.room).toBeUndefined();
  });
  it('says on the canvas whose room an element is, and which part shows there', () => {
    picked = (parts) => parts.slice(1);
    const { el } = screen(part('probe', 'pages', {}, [part('text', 'a', { text: 'A' })]), { around: { design: true, paneOf: (name) => `${name}: a` } });
    const room = el.querySelector('[data-room]');
    expect([room.dataset.room, room.hasAttribute('data-empty'), got.get('pages').pane]).toEqual(['pages', true, 'pages: a']);
  });
});
