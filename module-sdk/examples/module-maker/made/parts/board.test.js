// @vitest-environment jsdom
// A board: where a card goes, what it keeps then, and what is said of it. (Dragging itself is tested with the kit: kit/drag.test.js.)
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { speak } from 'notes-kit';
import { moveThing } from './board.js';
import { makeShow, part } from './testing.js';

vi.mock('notes-sdk', () => ({ notes: {}, context: () => ({}), connect: async () => ({}), block: {}, storage: {}, bar: { cover: () => () => {} }, ui: {} }));
// (jsdom knows no sizes: where a card is let go is said here.)
const drop = vi.hoisted(() => ({}));
vi.mock('../../../../kit/drag.js', () => ({ dragging: () => false, sortable: (given) => Object.assign(drop, given) }));

const COLUMNS = ['To do', 'Doing', 'Done'];
const TASKS = [['a', 'To do'], ['b', 'Doing'], ['c', 'To do'], ['d', 'Done'], ['e', 'To do']];
let show;
beforeAll(async () => void (show = await makeShow()));
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout'] });
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  HTMLElement.prototype.scrollIntoView = vi.fn();
});
afterEach(() => vi.useRealTimers());

function setUp(props, { tasks = TASKS, around, data, parts = [part('text', 'title', { text: '{title}' })] } = {}) {
  const made = tasks.map(([title, state, more]) => ({ id: title, title, ...(state != null && { state }), ...more }));
  const it = show({ data: { tasks: made, ...data }, parts: [part('board', 'board', { items: 'tasks', field: 'state', columns: COLUMNS, empty: 'Nothing here', ...props }, parts)], around });
  const lanes = () => [...it.el.querySelectorAll('.lane')];
  const cardsIn = (lane) => [...lane.querySelectorAll('.ticket')].filter((card) => !card.inert);
  const words = (card) => card.querySelector('.column').textContent;
  return {
    ...it,
    card: (title) => [...it.el.querySelectorAll('.ticket')].find((card) => words(card) === title),
    /** 'a c e | b | d' */
    columns: () => lanes().map((lane) => cardsIn(lane).map(words).join(' ')).join(' | '),
    titles: () => lanes().map((lane) => cardsIn(lane).map((card) => card.querySelector('p').textContent).join(' ')).join(' | '),
    names: () => lanes().map((lane) => `${lane.querySelector('h3').textContent} ${lane.querySelector('small').textContent}`),
    /** The order in the data, each with its column. */
    kept: () => it.data.tasks.map((task) => `${task.title}:${task.state ?? ''}`).join(' '),
    let(title, column, at) {
      const card = this.card(title);
      drop.onDrop(card, { list: column == null ? null : lanes()[column].querySelector('.lane-cards'), at, rect: card.getBoundingClientRect(), was: new Map() });
    },
    key(title, name, more) {
      const at = this.card(title).querySelector('button');
      at.focus();
      at.dispatchEvent(new KeyboardEvent('keydown', { key: name, shiftKey: true, bubbles: true, cancelable: true, ...more }));
    },
  };
}
const menu = () => [...document.querySelectorAll('.menu [role^=menuitem]')].filter((row) => !row.closest('.menu').inert);
const pick = (words) => menu().find((row) => row.textContent === words).click();

describe('where a thing goes in its list', () => {
  const at = (thing, where) => {
    const list = ['a', 'b', 'c', 'd'];
    moveThing(list, thing, where);
    return list.join('');
  };
  it('is before the next card, or behind the last', () => {
    expect([at('a', { before: 'd' }), at('d', { before: 'a' }), at('b', { before: 'c', after: 'd' }), at('a', { after: 'c' }), at('d', { after: 'a' })]).toEqual(['bcad', 'dabc', 'abcd', 'bcad', 'adbc']);
  });
  it('is where it was when nothing is beside it, or that is not in the list', () => {
    expect([at('a', {}), at('a', { before: 'x' }), at('x', { before: 'a' }), at('a', { after: 'a' })]).toEqual(['abcd', 'abcd', 'abcd', 'abcd']);
  });
});

describe('a board', () => {
  it('has each thing in its column, in the order of the list, and what has none in the first', () => {
    const { columns, names, kept } = setUp({}, { tasks: [...TASKS, ['f', 'Gone'], ['g']] });
    expect([columns(), names()]).toEqual(['a c e f g | b | d', ['To do 5', 'Doing 1', 'Done 1']]);
    expect(kept()).toBe('a:To do b:Doing c:To do d:Done e:To do f:Gone g:');
  });
  it('says what is in an empty column', () => {
    const { el, columns } = setUp({}, { tasks: [['a', 'Doing']] });
    expect([columns(), [...el.querySelectorAll('.nothing')].map((words) => words.hidden)]).toEqual([' | a | ', [false, true, false]]);
  });
  it('moves what was dragged: its field, its place in the list, and then the code for it runs', () => {
    const it = setUp();
    it.let('a', 1, 0);
    expect([it.columns(), it.kept()]).toEqual(['c e | a b | d', 'a:Doing b:Doing c:To do d:Done e:To do']);
    it.let('e', 1, 1);
    expect([it.columns(), it.kept()]).toEqual(['c | a e b | d', 'a:Doing e:Doing b:Doing c:To do d:Done']);
    it.let('a', 2, 1);
    expect([it.columns(), it.kept()]).toEqual(['c | e b | d a', 'e:Doing b:Doing c:To do d:Done a:Done']);
    expect(it.told().map(([name, kind, thing, ...rest]) => [name, kind, thing.title, ...rest])).toEqual([['board', 'moved', 'a', 'Doing', 'To do'], ['board', 'moved', 'e', 'Doing', 'To do'], ['board', 'moved', 'a', 'Done', 'Doing']]);
  });
  it('moves it within its column, past cards of others', () => {
    const it = setUp();
    it.let('e', 0, 0);
    expect([it.columns(), it.kept()]).toEqual(['e a c | b | d', 'e:To do a:To do b:Doing c:To do d:Done']);
    it.let('e', 0, 2);
    expect([it.columns(), it.kept()]).toEqual(['a c e | b | d', 'a:To do b:Doing c:To do e:To do d:Done']);
    expect(it.told()[1].slice(3)).toEqual(['To do', 'To do']);
  });
  it('changes nothing when it is let go where it was, or outside', () => {
    const it = setUp({}, { tasks: [...TASKS, ['f', 'Gone']] });
    it.let('c', 0, 1);
    it.let('a', null, 0);
    it.let('f', 0, 3);
    expect([it.columns(), it.told(), it.kept()]).toEqual(['a c e f | b | d', [], 'a:To do b:Doing c:To do d:Done e:To do f:Gone']);
  });
  it('of a list that is worked out changes only the field', () => {
    const it = setUp({ items: "where(tasks, 'done', false)" }, { tasks: [['a', 'To do', { done: false }], ['b', 'To do', { done: true }], ['c', 'To do', { done: false }]] });
    expect(it.columns()).toBe('a c |  | ');
    it.let('c', 1, 0);
    expect([it.columns(), it.kept()]).toEqual(['a | c | ', 'a:To do b:To do c:Doing']);
  });
  it('shows only some when it is told so, and those keep their order among the others', () => {
    const it = setUp({ only: "title != 'c'" });
    expect(it.columns()).toBe('a e | b | d');
    it.let('e', 0, 0);
    expect(it.kept()).toBe('e:To do a:To do b:Doing c:To do d:Done');
  });
  it('can have columns from the data, as texts or as things', () => {
    const it = setUp({ from: 'lanes' }, { data: { lanes: [{ id: 1, title: 'New' }, { id: 2, title: 'Old' }, { id: 2, title: 'Twice' }] }, tasks: [['a', 2], ['b']] });
    expect([it.names(), it.columns()]).toEqual([['New 1', 'Old 1'], 'b | a']);
    it.let('b', 1, 0);
    expect(it.data.tasks.map((task) => task.state)).toEqual(['2', 2]);
    it.data.lanes = [];
    it.update();
    expect([it.names(), it.columns()]).toEqual([[' 2'], 'b a']);
  });
  it('has a text in the cards also where the columns are numbers, as that is what is kept', () => {
    const it = setUp({ from: 'weeks' }, { data: { weeks: [1, 2, 3] }, tasks: [['a', '3'], ['b', '']] });
    expect(it.columns()).toBe('b |  | a');
    it.let('b', 1, 0);
    expect([it.columns(), it.kept(), it.told()[0].slice(3)]).toEqual([' | b | a', 'a:3 b:2', ['2', '1']]);
  });
  it('keeps the words of the project, and shows them in the language of the app', async () => {
    await speak('de', { de: { 'To do': 'Offen', Doing: 'In Arbeit' } });
    const it = setUp();
    expect(it.names()).toEqual(['Offen 3', 'In Arbeit 1', 'Done 1']);
    it.let('a', 1, 1);
    expect([it.data.tasks.find((task) => task.title === 'a').state, it.told()[0].slice(3)]).toEqual(['Doing', ['Doing', 'To do']]);
    await speak('en');
  });
});

describe('without dragging', () => {
  it('Shift and the arrows move it, and the focus goes with it', () => {
    const it = setUp();
    it.key('c', 'ArrowUp');
    expect(it.columns()).toBe('c a e | b | d');
    it.key('c', 'ArrowUp');
    it.key('c', 'ArrowDown');
    it.key('c', 'ArrowDown');
    it.key('c', 'ArrowDown');
    expect(it.columns()).toBe('a e c | b | d');
    it.key('a', 'ArrowRight');
    expect(it.columns()).toBe('e c | a b | d');
    it.key('c', 'ArrowRight');
    it.key('c', 'ArrowRight');
    it.key('c', 'ArrowRight');
    expect(it.columns()).toBe('e | a b | d c');
    expect(document.activeElement.closest('.ticket')).toBe(it.card('c'));
    vi.runAllTimers();
    expect(HTMLElement.prototype.scrollIntoView.mock.contexts.at(-1)).toBe(it.card('c'));
    it.key('c', 'ArrowLeft', { shiftKey: false });
    it.key('c', 'ArrowLeft', { altKey: true });
    expect(it.columns()).toBe('e | a b | d c');
  });
  it('Shift and the arrows do that only, whatever is in the card', () => {
    const inside = [part('rating', 'stars', { data: 'item.stars' }), part('tabs', 'tabs', {}, [part('tab', 'one', { text: 'One' }), part('tab', 'two', { text: 'Two' })])];
    const it = setUp({}, { tasks: [['a', 'To do', { stars: 3 }]], parts: [part('text', 'title', { text: '{title}' }), ...inside] });
    for (const [at, column] of [['.stars input:checked', ' | a | '], ['[role=tab]', ' |  | a']]) {
      it.el.querySelector(at).dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', shiftKey: true, bubbles: true, cancelable: true }));
      expect([at, it.titles(), it.data.tasks[0].stars, it.view('tabs').value]).toEqual([at, column, 3, 'one']);
    }
  });
  it('so does its menu, which says where it is', () => {
    const it = setUp();
    it.card('c').querySelector('button').click();
    expect(menu().map((row) => [row.textContent, row.getAttribute('aria-checked'), row.disabled])).toEqual([['To do', 'true', false], ['Doing', 'false', false], ['Done', 'false', false], ['Move up', null, false], ['Move down', null, false]]);
    pick('Done');
    expect([it.columns(), menu()]).toEqual(['a e | b | d c', []]);
    it.card('a').querySelector('button').click();
    expect(menu().find((row) => row.textContent === 'Move up').disabled).toBe(true);
    pick('Move down');
    expect(it.columns()).toBe('e a | b | d c');
    it.card('a').querySelector('button').click();
    pick('To do');
    expect(it.told().length).toBe(2);
  });
  it('the card itself is what the keys go to when it has no button, unless it can be pressed', () => {
    const buttons = (it) => [...it.el.querySelectorAll('.ticket > button')].filter((button) => !button.hidden).length;
    const stops = (it) => [it.card('a').getAttribute('tabindex'), it.card('a').querySelector('.column').getAttribute('tabindex')];
    expect([buttons(setUp()), stops(setUp())]).toEqual([5, [null, null]]);
    const bare = setUp({ menu: false });
    expect([buttons(bare), stops(bare)]).toEqual([0, ['0', null]]);
    bare.card('a').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', shiftKey: true, bubbles: true }));
    expect(bare.columns()).toBe('c e | a b | d');
    expect(stops(setUp({ menu: false }, { around: { listens: () => true } }))).toEqual([null, '0']);
  });
  it('is not there where nothing can be changed', () => {
    const locked = setUp({}, { around: { canChange: () => false } });
    expect([locked.el.querySelectorAll('.ticket > button:not([hidden])').length, drop.canDrag(locked.card('a'))]).toEqual([0, false]);
    locked.key('a', 'ArrowRight');
    expect(locked.columns()).toBe('a c e | b | d');
    expect([setUp({ field: undefined }), setUp({}, { data: { tasks: ['x', 'y'] }, tasks: [] })].map((it) => drop.canDrag(it.el.querySelector('.ticket')))).toEqual([false, false]);
    const free = setUp();
    expect(drop.canDrag(free.card('a'))).toBe(true);
  });
  it('a press on a card is about its thing', () => {
    const it = setUp({ opens: 'task' });
    it.card('b').querySelector('.column').click();
    expect(it.world.open).toHaveBeenCalledWith('task', it.data.tasks[1]);
  });
});

it('on the canvas there is something in each column, and the first card is the one that is planned', () => {
  const samples = () => [1, 2, 3, 4].map((n) => ({ id: n, title: `Title ${n}`, state: `State ${n}` }));
  const it = setUp({}, { tasks: [], around: { design: true, samples } });
  expect(it.columns()).toBe('Title 1 Title 4 | Title 2 | Title 3');
  expect([...it.el.querySelectorAll('.ticket')].filter((card) => !card.hasAttribute('data-copy')).map((card) => card.textContent)).toEqual(['Title 1']);
  expect([...it.el.querySelectorAll('button')].map((button) => button.tabIndex)).toEqual([-1, -1, -1, -1]);
  const own = setUp({}, { tasks: [['a', 'Done'], ['b', 'Doing']], around: { design: true, samples } });
  expect([own.columns(), own.card('b').hasAttribute('data-copy'), own.card('a').hasAttribute('data-copy')]).toEqual([' | b | a', false, true]);
});
