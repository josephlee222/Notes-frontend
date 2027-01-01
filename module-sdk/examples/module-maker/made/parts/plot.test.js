// The numbers of a chart: the scale of a line, its gaps, and the slices of a pie.
import { describe, expect, it } from 'vitest';
import { everyOf, isLow, pathsOf, scale, slicesOf } from './plot.js';

describe('the scale of a line', () => {
  it('goes between round numbers, from 0 on unless all lie close together', () => {
    expect([scale([3, 5, 2, 6]), scale([71.2, 70.1, 69.2]), scale([0.12, 0.4]), scale([1200, 8300])]).toEqual([{ min: 0, max: 6 }, { min: 69, max: 72 }, { min: 0, max: 0.4 }, { min: 0, max: 10000 }]);
  });
  it('has numbers below 0', () => {
    expect([scale([-4, 3]), scale([-1, -8]), scale([-71, -70])]).toEqual([{ min: -4, max: 4 }, { min: -8, max: 0 }, { min: -71, max: -70 }]);
  });
  it('is still a scale with one number, the same ones, or none', () => {
    expect([scale([5]), scale([5, 5]), scale([0, 0]), scale([-3]), scale([]), scale([null, null])]).toEqual([{ min: 0, max: 6 }, { min: 0, max: 6 }, { min: 0, max: 1 }, { min: -3, max: 0 }, { min: 0, max: 1 }, { min: 0, max: 1 }]);
  });
  it('begins where it is told to, and never above a number', () => {
    expect([scale([71, 70], 60), scale([5, 9], 7)]).toEqual([{ min: 60, max: 75 }, { min: 5, max: 9 }]);
  });
  it('holds all numbers, whatever they are', () => {
    for (let i = 0; i < 400; i++) {
      const values = Array.from({ length: 1 + (i % 5) }, () => (Math.random() - 0.4) * 10 ** (i % 9));
      const { min, max } = scale(values);
      expect(min <= Math.min(...values) + 1e-6 && max >= Math.max(...values) - 1e-6 && max > min, `${values}: ${min} ${max}`).toBe(true);
    }
  });
});

describe('a line', () => {
  it('has a gap where there is no number, and its ground at 0', () => {
    const { d, area, at, ground } = pathsOf([0, null, 10, 5], { min: 0, max: 10 });
    expect([d, at, ground]).toEqual(['M0 100M66.667 0L100 50', [{ x: 0, y: 100 }, null, { x: 66.667, y: 0 }, { x: 100, y: 50 }], 100]);
    expect(area).toBe('M0 100L0 100L0 100ZM66.667 100L66.667 0L100 50L100 100Z');
    expect(pathsOf([-5, 5], { min: -5, max: 5 }).ground).toBe(50);
    expect([pathsOf([70], { min: 69, max: 71 }).at, pathsOf([], { min: 0, max: 1 }).d]).toEqual([[{ x: 50, y: 50 }], '']);
  });
  it('has the number of a dot below it where the line comes down to it, and there is room', () => {
    const low = (values, i = values.length - 1) => isLow(pathsOf(values, { min: 0, max: 10 }).at, i);
    expect([low([8, 5]), low([2, 5]), low([5, 5]), low([8, 1]), low([5]), low([8, null, 5]), low([8, 5, 9], 1), low([8, 5, 2], 1)]).toEqual([true, false, false, false, false, false, true, false]);
  });
  it('has no more than seven names below', () => {
    for (const many of [1, 7, 8, 31, 366]) expect(Math.ceil(many / everyOf(many)), many).toBeLessThanOrEqual(7);
  });
});

describe('the slices of a pie', () => {
  const rows = (...values) => values.map((value, i) => ({ name: 'abcdefghij'[i], value }));
  it('are in the order of the list, each name once, and nothing for nothing', () => {
    expect(slicesOf([{ name: 'a', value: 2 }, { name: 'b', value: 1 }, { name: 'a', value: 3 }, { name: 'c', value: 0 }, { name: 'd', value: -4 }, { name: 'e', value: null }], 'Other')).toEqual([{ name: 'a', value: 5, tone: 1 }, { name: 'b', value: 1, tone: 2 }]);
    expect(slicesOf([], 'Other')).toEqual([]);
  });
  it('are six at most: the sixth is grey, with its own name or for all that is over', () => {
    expect(slicesOf(rows(1, 1, 1, 1, 1, 1), 'Other').map(({ name, tone }) => `${name}${tone}`)).toEqual(['a1', 'b2', 'c3', 'd4', 'e5', 'f0']);
    expect(slicesOf(rows(1, 1, 1, 1, 1, 1, 4), 'Other').at(-1)).toEqual({ name: 'Other', value: 5, tone: 0 });
    expect(slicesOf(rows(1, 1, 1, 1, 1, 1, 4), 'Other').length).toBe(6);
  });
});
