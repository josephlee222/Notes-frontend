// @vitest-environment jsdom
// Stars: what a press and the keys do, and what they show.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { makeShow, part } from './testing.js';

vi.mock('notes-sdk', () => ({ notes: {}, context: () => ({}), connect: async () => ({}), block: {}, storage: {}, bar: {}, ui: {} }));
let show;
beforeAll(async () => void (show = await makeShow()));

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
