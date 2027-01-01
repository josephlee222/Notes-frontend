import { expect, it } from 'vitest';
import { checkWords } from 'notes-kit/testing';
import { SORTS, STATES } from './books.js';
import { texts } from './texts.js';

it('has every word in every language', () => {
  expect(checkWords(import.meta.dirname, texts, [...Object.values(STATES), ...Object.values(SORTS)])).toEqual([]);
});
