// @vitest-environment jsdom
// A chart on the page: its three looks, what it says to who can't see it, and what is pointed at.
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { fitNames } from './names.js';
import { makeShow, part } from './testing.js';

vi.mock('notes-sdk', () => ({ notes: {}, context: () => ({}), connect: async () => ({}), block: {}, storage: {}, bar: {}, ui: {} }));
let show;
beforeAll(async () => void (show = await makeShow()));
beforeEach(() => vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} }));
afterEach(() => vi.useRealTimers());
const BILLS = [{ id: 'a', kind: 'Rent', price: 75 }, { id: 'b', kind: 'Food', price: 20 }, { id: 'c', kind: 'Food', price: 5 }];
const says = (el) => el.querySelector('[role=img]').getAttribute('aria-label');

describe('a chart', () => {
  it('is made of bars, as it was before there were other looks', () => {
    vi.useFakeTimers({ now: new Date(2027, 0, 1, 12) });
    const { el } = show({ data: { week: [3, 0, 6] }, parts: [part('chart', 'one', { values: 'week', labels: 'weekdays' })] });
    const bars = [...el.querySelectorAll('.bar')];
    expect(bars.map((bar) => `${bar.textContent} ${bar.querySelector('i').style.height}`)).toEqual(['S 0%', 'S 0%', 'M 0%', 'T 0%', 'W 50%', 'T 0%', 'F 100%']);
    expect(bars.map((bar) => bar.className.trim())).toEqual(['bar zero', 'bar zero', 'bar zero', 'bar zero', 'bar', 'bar zero', 'bar marked']);
    expect(says(el)).toBe('Sat: 0, Sun: 0, Mon: 0, Tue: 0, Wed: 3, Thu: 0, Fri: 6');
  });
  it('keeps its bars when the numbers change, and draws nothing when they do not', () => {
    const { el, data, update } = show({ data: { week: [3, 6] }, parts: [part('chart', 'one', { values: 'week' })] });
    const [first] = el.querySelectorAll('.bar');
    const set = vi.spyOn(first.querySelector('i').style, 'height', 'set');
    update();
    expect(set).not.toHaveBeenCalled();
    data.week.push(12);
    update();
    expect([el.querySelectorAll('.bar')[0] === first, el.querySelectorAll('.bar').length, first.querySelector('i').style.height]).toEqual([true, 3, '25%']);
  });
  it('marks the highest, and all of them when there are several', () => {
    const { el } = show({ data: { points: [14, 3, 14, 5] }, parts: ['bars', 'line'].map((look) => part('chart', look, { look, values: 'points', mark: 'highest' })) });
    expect([...el.querySelectorAll('.bar')].map((bar) => bar.classList.contains('marked'))).toEqual([true, false, true, false]);
    // (A number stands at the one of a line, and two would be in each other's way.)
    expect([...el.querySelectorAll('.dot')].map((dot) => dot.classList.contains('marked'))).toEqual([true, false, false, false]);
  });
  it('is a line with its numbers, and a gap where one is missing', () => {
    const { el } = show({ data: { all: [{ id: 'a', day: '2026-12-30', kg: 71 }, { id: 'b', day: '2026-12-31' }, { id: 'c', day: '2027-01-01', kg: 70 }] }, parts: [part('chart', 'one', { look: 'line', values: 'all', field: 'kg', labels: 'names', nameField: 'day' })] });
    expect([...el.querySelectorAll('.scale small, .names small')].map((one) => one.textContent)).toEqual(['71', '70', '12/30', '12/31', '1/1']);
    expect([el.querySelectorAll('.dot').length, el.querySelector('.dot.marked').textContent, says(el)]).toEqual([2, '70', '12/30: 71, 1/1: 70']);
  });
  it('is a pie of what things add up to, or of how many there are', () => {
    const { el, world, update } = show({ data: { bills: BILLS }, parts: [part('chart', 'one', { look: 'pie', values: 'bills', field: 'price', nameField: 'kind' })] });
    expect([says(el), el.querySelector('b').textContent]).toEqual(['Rent: 75 (75%), Food: 25 (25%)', '100']);
    for (const arc of el.querySelectorAll('circle')) expect(+arc.getAttribute('stroke-dashoffset')).toBeGreaterThanOrEqual(0);
    world.set.set('one', { props: { field: undefined } });
    update();
    expect([says(el), el.querySelector('b').textContent]).toEqual(['Rent: 1 (33%), Food: 2 (67%)', '3']);
  });
  it('has a year below it as it is, and not as a number of things', () => {
    const years = [2025, 2026].map((year) => ({ id: `y${year}`, year, kg: 1200 }));
    const { el } = show({ data: { years }, parts: ['bars', 'line', 'pie'].map((look) => part('chart', look, { look, values: 'years', field: 'kg', labels: 'names', nameField: 'year' })) });
    expect([...el.querySelectorAll('[role=img]')].map((one) => one.getAttribute('aria-label'))).toEqual(['2025: 1,200, 2026: 1,200', '2025: 1,200, 2026: 1,200', '2025: 1,200 (50%), 2026: 1,200 (50%)']);
  });
  it('counts texts, and has each number for itself', () => {
    const { el } = show({ data: { votes: ['Tea', 'Coffee', 'Tea'], parts: [1, 3] }, parts: [part('chart', 'one', { look: 'pie', values: 'votes' }), part('chart', 'two', { look: 'pie', values: 'parts' })] });
    expect([...el.querySelectorAll('[role=img]')].map((one) => one.getAttribute('aria-label'))).toEqual(['Tea: 2 (67%), Coffee: 1 (33%)', '1: 1 (25%), 2: 3 (75%)']);
  });
  it('says when there is nothing to show', () => {
    for (const look of ['line', 'pie']) {
      const { el } = show({ data: { none: [] }, parts: [part('chart', 'one', { look, values: 'none' })] });
      expect([says(el), el.textContent]).toEqual(['Nothing here yet', 'Nothing here yet']);
    }
  });
  it('becomes another one when its look is set, and back', () => {
    const { el, world, update } = show({ data: { week: [1, 2] }, parts: [part('chart', 'one', { values: 'week' })] });
    const shapes = ['pie', 'line', 'pie', 'bars', 'nonsense'].map((look) => {
      world.set.set('one', { props: { look } });
      update();
      return ['.bar', '.plot', '.ring-box'].filter((one) => el.querySelector(one)).join();
    });
    expect(shapes).toEqual(['.ring-box', '.plot', '.ring-box', '.bar', '.bar']);
  });
  it('shows something on the canvas, where there are no numbers yet', () => {
    const around = { design: true, samples: () => [{ kind: 'Kind 1' }, { kind: 'Kind 2' }] };
    const { el } = show({ data: { none: [] }, around, parts: ['bars', 'line', 'pie'].map((look) => part('chart', look, { look, values: 'none', nameField: 'kind' })) });
    expect([el.querySelectorAll('.bar').length, el.querySelectorAll('.dot').length, el.querySelector('.legend').textContent]).toEqual([7, 7, 'Kind 1267%Kind 2133%']);
  });
});

describe('the names below a chart', () => {
  // (jsdom has no layout: a letter is 7 wide, and where a name is for is said here.)
  const names = (words, wide) => {
    const room = Object.defineProperty(document.createElement('div'), 'clientWidth', { value: wide });
    const all = words.map((word, i) => Object.defineProperties(document.createElement('small'), { offsetParent: { value: room }, offsetLeft: { value: (i * wide) / (words.length - 1) }, offsetWidth: { value: word.length * 7 } }));
    fitNames(room, all);
    return all.map(({ style }, i) => (style.visibility ? '' : `${words[i]} ${parseFloat(style.translate)}`)).filter(Boolean);
  };
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July'];
  it('are all there when there is room, and inside at both ends', () => {
    expect(names(MONTHS, 600)).toEqual(['January 24.5', 'February 0', 'March 0', 'April 0', 'May 0', 'June 0', 'July -14']);
  });
  it('are fewer in less room, counted from the last', () => {
    expect(names(MONTHS, 300)).toEqual(['January 24.5', 'March 0', 'May 0', 'July -14']);
    expect(names(MONTHS, 130)).toEqual(['March 0', 'July -14']);
    expect(names(MONTHS, 60)).toEqual(['July -14']);
  });
  it('are left alone before they are on the page', () => {
    expect(names(MONTHS, 0).length).toBe(7);
  });
  it('are chosen once the width is there, and again when it changes', () => {
    let tell;
    vi.stubGlobal('ResizeObserver', class { constructor(fn) { tell = fn; } observe() {} disconnect() {} });
    const all = Array.from({ length: 21 }, (_, i) => ({ id: `c${i}`, name: `Chapter ${i + 1}`, n: i }));
    for (const look of ['bars', 'line']) {
      const { el } = show({ data: { all }, parts: [part('chart', 'one', { look, values: 'all', field: 'n', labels: 'names', nameField: 'name', most: 21 })] });
      const shown = () => [...el.querySelectorAll('small')].filter((one) => /^Chap/.test(one.textContent) && !one.style.visibility).length;
      expect([look, shown()]).toEqual([look, 7]);
      const room = el.querySelector('[role=img]');
      Object.defineProperty(room, 'clientWidth', { value: 200, configurable: true });
      for (const one of el.querySelectorAll('small')) Object.defineProperties(one, { offsetParent: { value: room }, offsetWidth: { value: 60 }, offsetLeft: { value: (+one.textContent.slice(8) / 21) * 200 } });
      tell();
      expect([look, shown()]).toEqual([look, 2]);
    }
  });
});

describe('what is pointed at in a chart', () => {
  /** jsdom has no layout: each bar is 10 wide. */
  const atBar = (el, i, type, pointerType = 'mouse') => {
    const node = el.querySelector('[role=img]');
    node.getBoundingClientRect = () => ({ left: 0, width: node.children.length * 10, top: 0, height: 100 });
    node.dispatchEvent(Object.assign(new MouseEvent(type, { bubbles: true, clientX: i * 10 + 5 }), { pointerType }));
  };
  const tip = () => document.querySelector('.tip')?.textContent;
  it('says its number, and no longer after the mouse left or the page was scrolled', () => {
    const { el } = show({ data: { week: [3, 5, 8] }, parts: [part('chart', 'one', { values: 'week', labels: 'numbers' })] });
    atBar(el, 1, 'pointermove');
    expect([tip(), el.querySelectorAll('.near').length, el.querySelector('.near').textContent]).toEqual(['2: 5', 1, '2']);
    atBar(el, 2, 'pointermove');
    expect([tip(), el.querySelector('.near').textContent]).toEqual(['3: 8', '3']);
    atBar(el, 2, 'pointerleave');
    expect([tip(), el.querySelector('.near, .picked')]).toEqual([undefined, null]);
    atBar(el, 0, 'pointermove');
    document.dispatchEvent(new Event('scroll'));
    expect(tip()).toBe(undefined);
  });
  it('is tapped with a finger, and a second tap or one elsewhere takes the label away', () => {
    const { el } = show({ data: { week: [3, 5, 8] }, parts: [part('chart', 'one', { values: 'week' }), part('text', 'two', { text: 'x' })] });
    const tap = (i) => (atBar(el, i, 'pointerdown', 'touch'), atBar(el, i, 'click', 'touch'));
    tap(1);
    expect(tip()).toBe('5');
    tap(1);
    expect(tip()).toBe(undefined);
    tap(2);
    el.querySelector('p').dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
    expect(tip()).toBe(undefined);
  });
  it('goes with its chart', () => {
    const { el, remove } = show({ data: { week: [3, 5] }, parts: [part('chart', 'one', { values: 'week' })] });
    atBar(el, 1, 'pointermove');
    remove();
    expect(tip()).toBe(undefined);
  });
});
