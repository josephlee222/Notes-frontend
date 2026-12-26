import { expect, it } from 'vitest';
import { placeIn } from './caret';

it('finds the place of a tap in the Markdown of an item', () => {
  const at = (text, shown, mark) => {
    const i = placeIn(text, shown, mark);
    return `${text.slice(0, i)}|${text.slice(i)}`;
  };
  expect(at('milk and eggs', 'milk and eggs', 5)).toBe('milk |and eggs');
  expect(at('**milk** and eggs', 'milk and eggs', 0)).toBe('|**milk** and eggs');
  expect(at('**milk** and eggs', 'milk and eggs', 2)).toBe('**mi|lk** and eggs');
  expect(at('**milk** and eggs', 'milk and eggs', 9)).toBe('**milk** and |eggs');
  expect(at('**milk** and eggs', 'milk and eggs', 13)).toBe('**milk** and eggs|');
  expect(at('see [the shop](https://example.com/the) now', 'see the shop now', 13)).toBe('see [the shop](https://example.com/the) |now');
  expect(at('[[Trip to Rome|the trip]] and 牛乳を買う', 'the trip and 牛乳を買う', 15)).toBe('[[Trip to Rome|the trip]] and 牛乳|を買う');
});
