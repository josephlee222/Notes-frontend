import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { spaced } from './spaced';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

test('the latest value, once in a while', () => {
  const got = [];
  const give = spaced((v) => got.push(v), 250);
  for (let i = 0; i < 90; i++) {
    give(i);
    vi.advanceTimersByTime(10);
  }
  expect(got).toEqual([24, 49, 74]);
  vi.runAllTimers();
  expect(got).toEqual([24, 49, 74, 89]);
});

test('at the end at once, and nothing after it', () => {
  const got = [];
  const give = spaced((v) => got.push(v), 250);
  give(1);
  give.now(2);
  vi.runAllTimers();
  expect(got).toEqual([2]);
  give(3);
  vi.runAllTimers();
  expect(got).toEqual([2, 3]);
});
