import { expect, it } from 'vitest';
import { extent, fit, visible } from './drawing';

const stroke = (points, size = 4, within = [400, 800]) => ({ color: '#000', size, points, within });

it('clearing is a step like a stroke: undoing it brings the drawing back', () => {
  const [a, b, c] = [stroke([[1, 1]]), stroke([[2, 2]]), stroke([[3, 3]])];
  expect(visible([a, b, { clear: true }])).toEqual([]);
  expect(visible([a, b, { clear: true }, c])).toEqual([c]);
  expect(visible([a, b])).toEqual([a, b]);
});

it('the drawing goes as far as its strokes, but not past the edge they were drawn at', () => {
  expect(extent([stroke([[10, 700], [300, 20]])])).toEqual([302, 702]);
  expect(extent([stroke([[500, 900]])])).toEqual([400, 800]);
  expect(extent([])).toEqual([0, 0]);
});

it('is shown at its own size, or smaller when the phone is turned and not all of it would show', () => {
  const items = [stroke([[10, 700], [300, 20]])];
  expect(fit(items, 400, 800)).toBe(1);
  expect(fit(items, 800, 351)).toBe(0.5);
  expect(fit([], 800, 351)).toBe(1);
  expect(fit([...items, { clear: true }], 800, 351)).toBe(1);
});
