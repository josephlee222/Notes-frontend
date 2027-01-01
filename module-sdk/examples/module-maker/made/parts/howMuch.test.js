// @vitest-environment jsdom
// A slider and stars: what they write, when the code hears of it, and what keys do.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { makeShow, part } from './testing.js';

vi.mock('notes-sdk', () => ({ notes: {}, context: () => ({}), connect: async () => ({}), block: {}, storage: {}, bar: {}, ui: {} }));
let show;
beforeAll(async () => void (show = await makeShow()));
const pull = (input, value, type) => {
  input.value = value;
  input.dispatchEvent(new Event(type, { bubbles: true }));
};

describe('a slider', () => {
  it('writes each step at once, and tells of it when it is let go', () => {
    const { el, data, heard } = show({ data: { pages: 4 }, parts: [part('slider', 'one', { data: 'pages', label: 'Pages', unit: 'pages', max: '20' })] });
    const input = el.querySelector('input');
    for (const value of [5, 6, 7]) pull(input, value, 'input');
    expect([data.pages, heard(), el.querySelector('output').textContent, input.getAttribute('aria-valuetext')]).toEqual([7, [], '7 pages', '7 pages']);
    pull(input, 7, 'change');
    expect(heard()).toEqual([7]);
    expect(input.getAttribute('aria-label')).toBe('Pages');
  });
  it('has limits that are sums, and leaves a number outside of them alone until someone pulls', () => {
    const { el, data, view, update } = show({ data: { pages: 40, goal: 30 }, parts: [part('slider', 'one', { data: 'pages', min: 'goal / 3', max: 'goal', step: 5 })] });
    const input = el.querySelector('input');
    expect([input.min, input.max, input.step, input.value, data.pages, view('one').value, el.querySelector('output').textContent]).toEqual(['10', '30', '5', '30', 40, 40, '40']);
    data.goal = 60;
    update();
    expect([input.max, input.value, input.style.getPropertyValue('--at')]).toEqual(['60', '40', '50%']);
    pull(input, 25, 'change');
    expect(data.pages).toBe(25);
  });
  it('keeps its number itself without data, and can be locked', () => {
    const { el, view, world, update } = show({ parts: [part('slider', 'one', { max: 'nonsense(' })] });
    const input = el.querySelector('input');
    pull(input, 3, 'change');
    expect([view('one').value, input.max, el.querySelector('output').textContent]).toEqual([3, '10', '3']);
    view('one').value = 'x';
    expect(view('one').value).toBe(0);
    world.set.set('one', { disabled: true });
    update();
    expect(input.disabled).toBe(true);
  });
});

describe('stars', () => {
  const setUp = (stars = 3, props) => {
    const it = show({ data: { stars }, parts: [part('rating', 'one', { data: 'stars', label: 'How was it?', ...props })] });
    const at = (n) => it.el.querySelectorAll('input')[n - 1];
    const on = () => it.el.querySelectorAll('.on').length;
    const key = (name) => it.el.querySelector('.stars').dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }));
    return { ...it, at, on, key };
  };
  it('take a press, and a press on the chosen one takes all away', () => {
    const { data, at, on, heard } = setUp();
    expect([on(), at(3).checked, at(3).getAttribute('aria-label')]).toEqual([3, true, '3 of 5']);
    at(5).click();
    expect([data.stars, on()]).toEqual([5, 5]);
    at(5).click();
    expect([data.stars, on(), at(5).checked, heard()]).toEqual([0, 0, false, [5, 0]]);
    at(5).click();
    expect(data.stars).toBe(5);
  });
  it('go up and down with the arrows, from nothing to all', () => {
    const { data, key, at } = setUp(0);
    for (const [name, value] of [['ArrowRight', 1], ['ArrowUp', 2], ['End', 5], ['ArrowRight', 5], ['ArrowLeft', 4], ['Home', 1], ['ArrowDown', 0], ['ArrowDown', 0], ['3', 3], ['9', 5], ['Delete', 0]]) {
      key(name);
      expect([name, data.stars]).toEqual([name, value]);
    }
    key('4');
    expect(document.activeElement).toBe(at(4));
  });
  it('show half a star as a whole one, and as many as they have', () => {
    expect([setUp(3.5).on(), setUp(99).on(), setUp(-2).on(), setUp('x').on(), setUp(7, { most: 8 }).on(), setUp(7, { most: 50 }).el.querySelectorAll('label').length]).toEqual([4, 5, 0, 0, 7, 10]);
  });
  it('only show what can not be changed', () => {
    const { el, world, update, data } = setUp();
    world.set.set('one', { disabled: true });
    update();
    const stars = el.querySelector('.stars');
    expect([stars.getAttribute('role'), stars.getAttribute('aria-label'), el.querySelectorAll('input').length, el.querySelectorAll('.on').length]).toEqual(['img', 'How was it?: 3 of 5', 0, 3]);
    stars.dispatchEvent(new KeyboardEvent('keydown', { key: '1', bubbles: true }));
    expect(data.stars).toBe(3);
  });
});
