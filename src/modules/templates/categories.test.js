import { expect, it } from 'vitest';
import { categoryName } from './categories';

it('a category reads the same wherever it is chosen or shown', () => {
  expect(['work', 'other'].map(categoryName)).toEqual(['Work', 'Other']);
  expect(categoryName('recipes')).toBe('Recipes'); // one this app doesn't know yet
});
