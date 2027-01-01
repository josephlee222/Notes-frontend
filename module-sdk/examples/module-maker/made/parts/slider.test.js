// @vitest-environment jsdom
// A slider: what it writes, when the code hears of it, and its limits.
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
    expect(input.getAttribute('aria-label')).toBe('Number');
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
