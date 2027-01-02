import { expect, it, vi } from 'vitest';
import { steady } from './steady';

it('makes the change also when the page was closed meanwhile', () => {
  const change = vi.fn();
  steady(null, change);
  expect(change).toHaveBeenCalledTimes(1);
});
