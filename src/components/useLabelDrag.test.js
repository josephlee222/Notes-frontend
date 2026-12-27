import { expect, it } from 'vitest';
import { takes } from './useLabelDrag';

const work = { key: 'work' };
const plans = { key: 'work/plans', parent: work };

it('a label can go into another one', () => {
  expect(takes(plans, 'study')).toBe(true);
  expect(takes(work, 'study/maths')).toBe(true);
  expect(takes(plans, 'work/plans b')).toBe(true); // (the name only begins the same)
});

it('not into itself, what is in it, or the one it is in already', () => {
  expect(takes(plans, 'work/plans')).toBe(false);
  expect(takes(work, 'work/plans')).toBe(false);
  expect(takes(plans, 'work')).toBe(false);
});

it('only a nested label can go to the top level', () => {
  expect(takes(plans, '')).toBe(true);
  expect(takes(work, '')).toBe(false);
});
