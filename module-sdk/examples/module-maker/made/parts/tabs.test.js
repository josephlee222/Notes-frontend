// @vitest-environment jsdom
// Tabs: which one shows, how one gets to another, and what is kept and told of it.
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { makeShow, part } from './testing.js';

vi.mock('notes-sdk', () => ({ notes: {}, context: () => ({}), connect: async () => ({}), block: {}, storage: {}, bar: { cover: () => () => {} }, ui: {} }));
let show;
beforeAll(async () => void (show = await makeShow()));
beforeEach(() => vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} }));

const page = (name, text, props) => part('tab', name, { text, ...props }, [part('text', `in-${name}`, { text: `This is ${name}` })]);
const PAGES = [page('first', 'Board'), page('second', 'Month'), page('third', 'Costs of {who}')];
function setUp({ props, pages = PAGES, data, around } = {}) {
  const it = show({ data: { who: 'Ann', tab: '', ...data }, parts: [part('tabs', 'tabs', props, pages)], around });
  const labels = () => [...it.el.querySelectorAll('[role=tab]')];
  return {
    ...it,
    labels,
    words: () => labels().map((label) => label.textContent).join(', '),
    open: () => it.view('tabs').value,
    shows: () => it.el.querySelector('.panes').textContent,
    press: (words) => labels().find((label) => label.textContent === words).click(),
    key: (key, more) => document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...more })),
  };
}

describe('tabs', () => {
  it('show the first page, and draw only that one', () => {
    const { words, shows, open, el } = setUp();
    expect([words(), shows(), open(), el.querySelectorAll('[role=tabpanel]').length]).toEqual(['Board, Month, Costs of Ann', 'This is first', 'first', 1]);
  });
  it('open another one when its label is pressed, and say so', () => {
    const { press, shows, open, heard } = setUp();
    press('Month');
    expect([shows(), open(), heard()]).toEqual(['This is second', 'second', ['second']]);
    press('Month');
    expect(heard()).toEqual(['second']);
  });
  it('say what belongs to what, and that one can get there with Tab once', () => {
    const { labels, press, el } = setUp();
    press('Month');
    const panel = el.querySelector('[role=tabpanel]');
    expect(el.querySelector('[role=tablist]').contains(labels()[0])).toBe(true);
    expect(labels().map((label) => [label.getAttribute('aria-selected'), label.tabIndex, label.getAttribute('aria-controls')])).toEqual([['false', -1, null], ['true', 0, panel.id], ['false', -1, null]]);
    expect(panel.getAttribute('aria-labelledby')).toBe(labels()[1].id);
  });
  it('go with the arrows, around the end, and to the first and the last', () => {
    const { labels, open, key } = setUp();
    labels()[0].focus();
    const seen = ['ArrowRight', 'ArrowLeft', 'ArrowLeft', 'ArrowRight', 'End', 'Home'].map((name) => {
      key(name);
      return [open(), document.activeElement.textContent].join(' ');
    });
    expect(seen).toEqual(['second Month', 'first Board', 'third Costs of Ann', 'first Board', 'third Costs of Ann', 'first Board']);
    key('ArrowRight', { altKey: true });
    key('a');
    expect(open()).toBe('first');
  });
  it('have no label for one that does not show, and open the first instead of it', () => {
    const { world, update, words, shows, view, open, press } = setUp();
    press('Month');
    world.set.set('second', { hidden: true });
    update();
    expect([words(), shows(), open()]).toEqual(['Board, Costs of Ann', 'This is first', 'first']);
    view('tabs').does.open('second');
    expect(open()).toBe('first');
    world.set.set('second', { hidden: false });
    update();
    expect([words(), open()]).toEqual(['Board, Month, Costs of Ann', 'second']);
  });
  it('follow "Show only when", also when nothing is left', () => {
    const { data, update, words, shows, el } = setUp({ pages: [page('first', 'Board', { showWhen: 'who' })] });
    data.who = '';
    update();
    expect([words(), shows(), el.querySelector('[role=tablist]').hidden]).toEqual(['', '', true]);
  });
  it('are opened from the code', () => {
    const { view, shows, heard, open } = setUp();
    view('tabs').does.open('third');
    expect(shows()).toBe('This is third');
    view('tabs').value = 'second';
    view('tabs').value = 'nothing';
    expect([open(), heard()]).toEqual(['second', ['third', 'second']]);
  });
  it('have icons, and other words when those change', () => {
    const { data, update, labels } = setUp({ pages: [page('first', 'Of {who}', { icon: { name: 'Add', d: 'M1 1h2' } }), page('second', '', { icon: 'M2 2h2' })] });
    const first = labels()[0];
    data.who = 'Bo';
    update();
    expect([labels()[0] === first, first.textContent, labels().map((label) => label.querySelector('path').getAttribute('d'))]).toEqual([true, 'Of Bo', ['M1 1h2', 'M2 2h2']]);
  });
});

describe('which one is open, kept in data,', () => {
  it('is its name, and goes there and comes from there', () => {
    const { data, update, press, open, shows } = setUp({ props: { data: 'tab' }, data: { tab: 'third' } });
    expect(open()).toBe('third');
    press('Board');
    expect([data.tab, open()]).toEqual(['first', 'first']);
    data.tab = 'second';
    update();
    expect(shows()).toBe('This is second');
  });
  it('is the first when there is none of that name, which stays as it is', () => {
    const { data, open } = setUp({ props: { data: 'tab' }, data: { tab: 'gone' } });
    expect([open(), data.tab]).toEqual(['first', 'gone']);
  });
  it('is only looked at where nothing can be changed', () => {
    const { data, press, open, heard } = setUp({ props: { data: 'tab' }, data: { tab: 'third' }, around: { canChange: () => false } });
    expect(open()).toBe('third');
    press('Board');
    expect([open(), data.tab, heard()]).toEqual(['first', 'third', []]);
  });
});

describe('on the canvas', () => {
  it('the one shows that the planner says, and nothing opens', () => {
    const around = { design: true, paneOf: (name) => (name === 'tabs' ? 'second' : undefined) };
    const { shows, press, open, el, labels } = setUp({ around });
    press('Board');
    expect([shows(), open(), labels().map((label) => label.dataset.tab)]).toEqual(['This is second', 'second', ['first', 'second', 'third']]);
    expect([...el.querySelectorAll('[data-room]')].map((room) => room.dataset.room)).toEqual(['tabs', 'second']);
  });
  it('one that only sometimes shows is pale', () => {
    const { labels } = setUp({ around: { design: true }, pages: [...PAGES, page('last', 'Last', { showWhen: '1 > 2' })] });
    expect(labels().map((label) => 'away' in label.dataset)).toEqual([false, false, false, true]);
  });
});
