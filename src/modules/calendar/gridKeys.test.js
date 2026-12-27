import { expect, test } from 'vitest';
import { dayByKey } from './gridKeys';

const go = (key, y, m, d, held = {}) => {
  const to = dayByKey({ key, ...held }, new Date(y, m - 1, d));
  return to && `${to.getFullYear()}-${to.getMonth() + 1}-${to.getDate()}`;
};

test('arrows go a day or a week on, also into the next month or year', () => {
  expect(go('ArrowRight', 2026, 12, 31)).toBe('2027-1-1');
  expect(go('ArrowLeft', 2026, 3, 1)).toBe('2026-2-28');
  expect(go('ArrowDown', 2026, 12, 27)).toBe('2027-1-3');
  expect(go('ArrowUp', 2026, 12, 27)).toBe('2026-12-20');
});

test('Home and End stay in the week, which starts on Monday', () => {
  expect(go('Home', 2026, 12, 27)).toBe('2026-12-21'); // a Sunday
  expect(go('End', 2026, 12, 27)).toBe('2026-12-27');
  expect(go('End', 2026, 12, 28)).toBe('2027-1-3');
});

test('Page Up and Page Down keep the day, or take the last one of a shorter month', () => {
  expect(go('PageDown', 2026, 1, 31)).toBe('2026-2-28');
  expect(go('PageDown', 2026, 12, 15)).toBe('2027-1-15');
  expect(go('PageUp', 2026, 3, 31)).toBe('2026-2-28');
  expect(go('PageUp', 2026, 1, 5)).toBe('2025-12-5');
});

test('other keys, and those of the browser, are left alone', () => {
  expect(go('Enter', 2026, 12, 27)).toBe(null);
  expect(go('ArrowLeft', 2026, 12, 27, { altKey: true })).toBe(null);
});
